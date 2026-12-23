import * as THREE from 'three';
import { createBalancedStudioEnvScene } from './lobbyThemes.ts';
import {
  ALL_SKIN_CATALOG,
  RP_RARITY_META,
  VEHICLE_SKIN_CATALOG,
  XSUIT_CATALOG,
  normalizeEquippedSkins,
  type CreatureId,
  type EmoteId,
  type EquippedSkins,
  type PetId,
  type PetVariantId,
  type RewardKind,
  type SkinItem,
  type SkinRarity,
  type VehicleKind,
  type WeaponId,
} from '../shared/types.ts';
import {
  createCargoPlaneGroup,
  createOperatorRig,
  createPetRig,
  createTacticalGearBundle,
  createVehicleGroup,
  createWeaponVisualBundle,
} from './characters.ts';
import { createProceduralTextures, type ProceduralTextureSet } from './textures.ts';
import { buildConicalRoninHat, buildStarforgeCrystal, buildThrowableMesh } from './xsuitVfx.ts';
import {
  GlbBotAnimator,
  GlbPetAnimator,
  getCreatureGlbArchetype,
  hasCachedCharacterGlbTemplate,
  hasCachedPetGlbTemplate,
  onGlbTemplatesReady,
  preloadAllGlbTemplates,
  shouldUseBuiltinRealisticRig,
} from './glbCharacter.ts';

export interface RewardVisualSpec {
  kind: RewardKind | 'crate' | 'pet' | 'supply';
  skinId?: string;
  vehicleSkinId?: string;
  vehicleKind?: VehicleKind;
  emoteId?: EmoteId;
  creatureId?: CreatureId;
  petId?: PetId;
  petVariant?: PetVariantId;
  supplyType?: 'starforge_stone' | 'star_fragment' | 'paint';
  xSuitLevel?: number;
  equippedSkins?: Partial<EquippedSkins>;
  preferredWeapon?: WeaponId;
  amount?: number;
  crateType?: 'classic' | 'premium';
  isRebate?: boolean;
  rarity?: SkinRarity;
}

export interface BuiltRewardModel {
  group: THREE.Group;
  update?: (dt: number, elapsed: number) => void;
  defaultRadius: number;
  targetY: number;
  /** Optional closer camera preset when user toggles zoom */
  zoomRadius?: number;
  zoomTargetY?: number;
  /** Initial Y rotation in radians */
  initialYaw?: number;
  dispose: () => void;
}

export interface AnimatedCrateRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  seamMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  glowLight: THREE.PointLight;
  dispose: () => void;
}

let cachedSoftwareGl: boolean | null = null;

export function isSoftwareWebGL(
  gl?: WebGLRenderingContext | WebGL2RenderingContext | null
): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (!gl) return false;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) ?? ''
    );
    cachedSoftwareGl = /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i.test(rendererStr);
  } catch {
    cachedSoftwareGl = false;
  }
  return cachedSoftwareGl;
}

let sharedTextureSet: ProceduralTextureSet | null = null;
const protectedTextures = new WeakSet<THREE.Texture>();

function getSharedTextures(): ProceduralTextureSet {
  if (!sharedTextureSet) {
    sharedTextureSet = createProceduralTextures(2, true);
    for (const val of Object.values(sharedTextureSet as unknown as Record<string, unknown>)) {
      if (val && (val as THREE.Texture).isTexture) {
        protectedTextures.add(val as THREE.Texture);
      }
    }
  }
  return sharedTextureSet;
}

export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared && !seenGeos.has(mesh.geometry)) {
      seenGeos.add(mesh.geometry);
    }
    const rawMat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(rawMat)) {
      for (const m of rawMat) {
        if (m && !m.userData?.shared) seenMats.add(m);
      }
    } else if (rawMat && !rawMat.userData?.shared) {
      seenMats.add(rawMat);
    }
  });
  for (const g of seenGeos) g.dispose();
  for (const m of seenMats) {
    const ownedTex = m.userData?.ownedTextures as THREE.Texture[] | undefined;
    if (ownedTex) {
      for (const t of ownedTex) {
        if (!protectedTextures.has(t)) t.dispose();
      }
    }
    m.dispose();
  }
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

function computeVisibleBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((obj) => {
    if (!obj.visible) return;
    // Check ancestor visibility up to root
    let p: THREE.Object3D | null = obj.parent;
    while (p && p !== root) {
      if (!p.visible) return;
      p = p.parent;
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
        meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(meshBox);
      }
    }
  });
  return box;
}

function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

function buildXSuitAura(
  primaryHex: number,
  accentHex: number,
  auraHex: number,
  wingStyle: string
): { group: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group; halo: THREE.Mesh } {
  const group = new THREE.Group();
  const leftWing = new THREE.Group();
  const rightWing = new THREE.Group();
  leftWing.position.set(-0.14, 1.34, -0.18);
  rightWing.position.set(0.14, 1.34, -0.18);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: auraHex,
    emissiveIntensity: 0.42,
    metalness: 0.88,
    roughness: 0.18,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    metalness: 0.82,
    roughness: 0.24,
  });

  const bladeCount = wingStyle === 'raven' ? 6 : 5;
  for (let i = 0; i < bladeCount; i++) {
    const t = i / (bladeCount - 1);
    const len = 0.62 - t * 0.24 + (i === 1 ? 0.12 : 0);
    const wid = 0.085 - t * 0.022;
    const geo = new THREE.BoxGeometry(len, wid, 0.022);
    const lMesh = new THREE.Mesh(geo, i % 2 === 0 ? bladeMat : spineMat);
    const rMesh = new THREE.Mesh(geo, i % 2 === 0 ? bladeMat : spineMat);
    const pitch = 0.48 - t * 0.78;
    const sweep = -0.32 - t * 0.12;
    lMesh.position.set(-len * 0.52, -t * 0.16 + 0.14, -t * 0.04);
    lMesh.rotation.set(0.12, -sweep, -pitch);
    rMesh.position.set(len * 0.52, -t * 0.16 + 0.14, -t * 0.04);
    rMesh.rotation.set(0.12, sweep, pitch);
    leftWing.add(lMesh);
    rightWing.add(rMesh);
  }

  const haloMat = new THREE.MeshBasicMaterial({
    color: auraHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.285, 6), haloMat);
  halo.position.set(0, 1.56, -0.22);

  group.add(leftWing, rightWing, halo);
  return { group, leftWing, rightWing, halo };
}

function buildParachute3D(skin: SkinItem): THREE.Group {
  const root = new THREE.Group();
  const cellCount = 9;
  const span = 1.65;
  const mats = [
    new THREE.MeshStandardMaterial({ color: skin.primaryHex, roughness: 0.66, metalness: 0.12 }),
    new THREE.MeshStandardMaterial({ color: skin.secondaryHex, roughness: 0.68, metalness: 0.1 }),
    new THREE.MeshStandardMaterial({
      color: skin.accentHex,
      emissive: skin.accentHex,
      emissiveIntensity: skin.rarity === 'Conqueror' || skin.rarity === 'Mythic' ? 0.18 : 0.0,
      roughness: 0.42,
      metalness: 0.35,
    }),
  ];
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.8 });
  const packAnchor = new THREE.Vector3(0, -0.68, 0);

  for (let i = 0; i < cellCount; i++) {
    const u = (i / (cellCount - 1)) * 2 - 1; // -1..1
    const x = u * (span * 0.5);
    const y = 0.52 - u * u * 0.34;
    const tilt = -u * 0.56;
    const cellW = span / cellCount - 0.008;
    const cellGeo = new THREE.BoxGeometry(cellW, 0.13, 0.62 - Math.abs(u) * 0.1);
    const matIdx = i === 4 ? 2 : i % 2 === 0 ? 0 : 1;
    const cell = new THREE.Mesh(cellGeo, mats[matIdx]);
    cell.position.set(x, y, 0);
    cell.rotation.z = tilt;
    root.add(cell);

    if (i % 2 === 0) {
      for (const zOff of [-0.22, 0.22]) {
        const start = new THREE.Vector3(x, y - 0.06, zOff);
        const dir = new THREE.Vector3().subVectors(packAnchor, start);
        const len = dir.length();
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, len, 5), cordMat);
        cord.position.copy(start).addScaledVector(dir, 0.5);
        cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        root.add(cord);
      }
    }
  }

  // Compact reserve pack at harness hub
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.14), mats[1]);
  pack.position.copy(packAnchor);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.16), mats[2]);
  buckle.position.set(0, -0.64, 0);
  root.add(pack, buckle);
  return root;
}

function buildCoins3D(amount: number, isRebate: boolean): THREE.Group {
  const root = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
    metalness: 0.94,
    roughness: 0.16,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.9,
    roughness: 0.26,
  });

  if (isRebate) {
    // Twin angled crimson-gold rebate voucher plaques (inspired by UC/Coin rebate tiles)
    const tex = makeCanvasTexture(512, 320, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#450a0a');
      g.addColorStop(0.5, '#991b1b');
      g.addColorStop(1, '#290606');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 14;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.strokeStyle = 'rgba(254,240,138,0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(34, 34, w - 68, h - 68);
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 96px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${amount}`, w / 2, h * 0.44);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('RP REBATE', w / 2, h * 0.76);
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.55,
      roughness: 0.24,
    });
    faceMat.userData.ownedTextures = [tex];

    const backCard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.055), [
      rimMat,
      rimMat,
      rimMat,
      rimMat,
      faceMat,
      faceMat,
    ]);
    backCard.position.set(-0.14, 0.14, -0.09);
    backCard.rotation.set(0.08, -0.22, 0.24);
    const frontCard = backCard.clone();
    frontCard.position.set(0.14, 0.0, 0.06);
    frontCard.rotation.set(-0.06, 0.14, -0.14);
    root.add(backCard, frontCard);
  }

  // Embossed standing hero coin
  const coinTex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx - 28, cy - 28, 12, cx, cy, 120);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.55, '#facc15');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.font = '900 108px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('C', cx, cy + 4);
  });
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinTex,
    metalness: 0.9,
    roughness: 0.18,
  });
  coinFaceMat.userData.ownedTextures = [coinTex];

  const heroCoin = new THREE.Mesh(
    new THREE.CylinderGeometry(isRebate ? 0.28 : 0.42, isRebate ? 0.28 : 0.42, 0.08, 32),
    [rimMat, coinFaceMat, coinFaceMat]
  );
  heroCoin.rotation.x = Math.PI / 2;
  heroCoin.position.set(isRebate ? -0.34 : 0.04, isRebate ? -0.22 : 0.18, isRebate ? 0.2 : 0.12);
  heroCoin.rotation.z = -0.18;
  root.add(heroCoin);

  // Stack of coins
  const stackCount = isRebate ? 4 : amount >= 250 ? 7 : 5;
  const flatGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.052, 24);
  for (let i = 0; i < stackCount; i++) {
    const c = new THREE.Mesh(flatGeo, [rimMat, goldMat, goldMat]);
    c.position.set(
      (isRebate ? 0.36 : -0.36) + Math.sin(i * 1.4) * 0.015,
      -0.3 + i * 0.055,
      (isRebate ? 0.16 : -0.06) + Math.cos(i * 1.1) * 0.015
    );
    root.add(c);
  }
  if (!isRebate) {
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(flatGeo, [rimMat, goldMat, goldMat]);
      c.position.set(0.38, -0.3 + i * 0.055, -0.08);
      root.add(c);
    }
  }
  return root;
}

function buildCouponTicket3D(isPremium: boolean): THREE.Group {
  const root = new THREE.Group();
  const c1 = isPremium ? '#3b0764' : '#0c4a6e';
  const c2 = isPremium ? '#881337' : '#1d4ed8';
  const accent = isPremium ? '#facc15' : '#38bdf8';

  const tex = makeCanvasTexture(512, 320, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#090d16');
    g.addColorStop(0.45, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Diagonal tactical stripes
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = -h; x < w + h; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 18, 0);
      ctx.lineTo(x - 62, h);
      ctx.lineTo(x - 80, h);
      ctx.closePath();
      ctx.fill();
    }

    // Outer metallic border
    ctx.strokeStyle = accent;
    ctx.lineWidth = 12;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Perforation tear line on left
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(132, 30);
    ctx.lineTo(132, h - 30);
    ctx.stroke();
    ctx.setLineDash([]);

    // Stylized crate glyph on stub
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(50, 118, 52, 46);
    ctx.beginPath();
    ctx.moveTo(50, 136);
    ctx.lineTo(102, 136);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(68, 142, 16, 10);

    // Typography
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 58px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isPremium ? 'PREMIUM' : 'CLASSIC', 160, 128);
    ctx.fillStyle = accent;
    ctx.font = '800 52px "Barlow Condensed", sans-serif';
    ctx.fillText('CRATE COUPON', 160, 186);
    ctx.fillStyle = 'rgba(226,232,240,0.82)';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('1× FREE SUPPLY DROP', 160, 236);
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: isPremium ? 0xfacc15 : 0x38bdf8,
    metalness: 0.9,
    roughness: 0.2,
    emissive: isPremium ? 0x713f12 : 0x0c4a6e,
    emissiveIntensity: 0.35,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    metalness: 0.48,
    roughness: 0.26,
  });
  faceMat.userData.ownedTextures = [tex];

  const card = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.055), [
    rimMat,
    rimMat,
    rimMat,
    rimMat,
    faceMat,
    faceMat,
  ]);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.76, 0.032), rimMat);
  root.add(bezel, card);
  root.rotation.set(0.08, -0.22, -0.09);
  return root;
}

function buildHexPlaque3D(isRpCard: boolean): THREE.Group {
  const root = new THREE.Group();
  const accent = isRpCard ? '#facc15' : '#34d399';
  const bgA = isRpCard ? '#1e293b' : '#064e3b';
  const bgB = isRpCard ? '#0f172a' : '#022c22';

  const tex = makeCanvasTexture(384, 384, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy - 30, 16, cx, cy, 185);
    g.addColorStop(0, bgA);
    g.addColorStop(1, bgB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const x = cx + Math.cos(a) * 150;
      const y = cy + Math.sin(a) * 150;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '900 112px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRpCard ? 'RP' : '2×', cx, cy - 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 44px "Barlow Condensed", sans-serif';
    ctx.fillText(isRpCard ? '+100 PTS' : 'XP BOOST', cx, cy + 68);
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: isRpCard ? 0xfacc15 : 0x34d399,
    metalness: 0.92,
    roughness: 0.18,
    emissive: isRpCard ? 0x713f12 : 0x065f46,
    emissiveIntensity: 0.3,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    metalness: 0.52,
    roughness: 0.24,
  });
  faceMat.userData.ownedTextures = [tex];

  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.085, 6), [
    rimMat,
    faceMat,
    faceMat,
  ]);
  hex.rotation.x = Math.PI / 2;
  hex.rotation.y = Math.PI / 6;
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.048, 6), rimMat);
  outer.rotation.x = Math.PI / 2;
  outer.rotation.y = Math.PI / 6;
  root.add(outer, hex);
  root.rotation.set(0.08, -0.18, 0.06);
  return root;
}

export function buildAnimatedCrate3D(
  crateType: 'classic' | 'premium',
  accentHex: number
): AnimatedCrateRig {
  const group = new THREE.Group();
  const isPrem = crateType === 'premium';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: isPrem ? 0x1e132c : 0x162234,
    metalness: 0.62,
    roughness: 0.34,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: isPrem ? 0x3b2a14 : 0x334155,
    metalness: 0.86,
    roughness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: isPrem ? 0xfacc15 : 0x94a3b8,
    metalness: 0.92,
    roughness: 0.18,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.9,
    metalness: 0.4,
    roughness: 0.2,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.95,
  });

  // Side stencil emblem texture
  const sideTex = makeCanvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = isPrem ? '#1e132c' : '#162234';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = isPrem ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = isPrem ? '#facc15' : '#38bdf8';
    ctx.font = '800 36px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPrem ? 'PREMIUM' : 'CLASSIC', w / 2, h * 0.42);
    ctx.fillStyle = 'rgba(241,245,249,0.75)';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SUPPLY CRATE', w / 2, h * 0.72);
  });
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, metalness: 0.45, roughness: 0.35 });
  sideMat.userData.ownedTextures = [sideTex];

  // Base body seated on y = 0
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.5, 0.7), bodyMat);
  base.position.y = 0.25;
  group.add(base);

  // Front & back stencil plates
  const plateGeo = new THREE.PlaneGeometry(0.7, 0.3);
  const frontPlate = new THREE.Mesh(plateGeo, sideMat);
  frontPlate.position.set(0, 0.24, 0.355);
  const backPlate = new THREE.Mesh(plateGeo, sideMat);
  backPlate.position.set(0, 0.24, -0.355);
  backPlate.rotation.y = Math.PI;
  group.add(frontPlate, backPlate);

  // Corner steel brackets
  const cornerGeo = new THREE.BoxGeometry(0.11, 0.54, 0.11);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pillar = new THREE.Mesh(cornerGeo, armorMat);
      pillar.position.set(sx * 0.46, 0.27, sz * 0.32);
      group.add(pillar);
    }
  }

  // Bottom skid bars
  const skidGeo = new THREE.BoxGeometry(1.04, 0.055, 0.1);
  for (const sz of [-0.26, 0.26]) {
    const skid = new THREE.Mesh(skidGeo, armorMat);
    skid.position.set(0, 0.028, sz);
    group.add(skid);
  }

  // Glowing horizontal seam strip + hidden inner energy core
  const seam = new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.036, 0.73), seamMat);
  seam.position.y = 0.5;
  const innerCore = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.32, 0.5), coreMat);
  innerCore.position.y = 0.34;
  group.add(seam, innerCore);

  // Hinged lid pivoting along back top edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.51, -0.35);

  const lidSlab = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.13, 0.74), bodyMat);
  lidSlab.position.set(0, 0.065, 0.35);
  const lidCrown = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.055, 0.52), armorMat);
  lidCrown.position.set(0, 0.155, 0.35);
  const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.02, 0.06), brassMat);
  lidTrim.position.set(0, 0.185, 0.35);
  lidPivot.add(lidSlab, lidCrown, lidTrim);

  // Front brass latches
  for (const sx of [-0.28, 0.28]) {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.05), brassMat);
    latch.position.set(sx, 0.0, 0.72);
    lidPivot.add(latch);
  }
  // Top side handles
  for (const sx of [-0.34, 0.34]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.28), brassMat);
    handle.position.set(sx, 0.16, 0.35);
    lidPivot.add(handle);
  }

  group.add(lidPivot);

  const glowLight = new THREE.PointLight(accentHex, 2.2, 4.5);
  glowLight.position.set(0, 0.65, 0.1);
  group.add(glowLight);

  return {
    group,
    lidPivot,
    seamMat,
    coreMat,
    glowLight,
    dispose: () => disposeObject3D(group),
  };
}

export function buildRewardModel3D(spec: RewardVisualSpec): BuiltRewardModel {
  const wrapper = new THREE.Group();
  const textures = getSharedTextures();

  if (spec.kind === 'pet' && spec.petId && spec.petId !== 'none') {
    if (hasCachedPetGlbTemplate(spec.petId)) {
      const glbPet = new GlbPetAnimator(spec.petId, spec.petVariant ?? 'default', false);
      glbPet.animate(0.016, 0.4, 'idle', 0);
      const box = computeVisibleBounds(glbPet.root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(0.35, size.x, size.y, size.z);
      const scale = 1.18 / maxDim;
      glbPet.root.position.set(-center.x * scale, -box.min.y * scale + 0.06, -center.z * scale);
      glbPet.root.scale.setScalar(scale);
      wrapper.add(glbPet.root);
      const h = size.y * scale;
      return {
        group: wrapper,
        defaultRadius: 2.25,
        targetY: Math.max(0.45, h * 0.54 + 0.06),
        initialYaw: 0.32,
        update: (dt, elapsed) => glbPet.animate(dt, elapsed, 'idle', 0),
        dispose: () => {
          glbPet.dispose();
          disposeObject3D(wrapper);
        },
      };
    }
    void preloadAllGlbTemplates();
    const pet = createPetRig(spec.petId, spec.petVariant ?? 'default', false);
    pet.animate(0.6, 'idle', 0);
    const box = computeVisibleBounds(pet.root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(0.35, size.x, size.y, size.z);
    const scale = 1.15 / maxDim;
    pet.root.position.set(-center.x * scale, -box.min.y * scale + 0.08, -center.z * scale);
    pet.root.scale.setScalar(scale);
    wrapper.add(pet.root);
    const h = size.y * scale;
    return {
      group: wrapper,
      defaultRadius: 2.35,
      targetY: Math.max(0.45, h * 0.54 + 0.08),
      initialYaw: 0.25,
      update: (_dt, elapsed) => pet.animate(elapsed, 'idle', 0),
      dispose: () => {
        pet.dispose?.();
        disposeObject3D(wrapper);
      },
    };
  }

  if (spec.kind === 'supply') {
    const mesh = buildStarforgeCrystal(spec.supplyType ?? 'starforge_stone');
    mesh.scale.setScalar(1.35);
    mesh.position.y = 0.92;
    wrapper.add(mesh);
    return {
      group: wrapper,
      defaultRadius: 2.15,
      targetY: 0.92,
      initialYaw: 0.35,
      update: (_dt, elapsed) => {
        mesh.position.y = 0.92 + Math.sin(elapsed * 2.2) * 0.04;
        mesh.rotation.y = elapsed * 0.9;
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (spec.kind === 'crate') {
    const isPrem = spec.crateType === 'premium';
    const accent = isPrem ? 0xfacc15 : 0x38bdf8;
    const crate = buildAnimatedCrate3D(isPrem ? 'premium' : 'classic', accent);
    wrapper.add(crate.group);
    return {
      group: wrapper,
      defaultRadius: 2.35,
      targetY: 0.36,
      initialYaw: 0.42,
      update: (_dt, elapsed) => {
        crate.group.position.y = Math.sin(elapsed * 1.9) * 0.02;
        crate.seamMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 3.1) * 0.25;
      },
      dispose: crate.dispose,
    };
  }

  if (spec.kind === 'coins') {
    const coins = buildCoins3D(spec.amount ?? 100, Boolean(spec.isRebate));
    coins.position.y = 0.82;
    wrapper.add(coins);
    return {
      group: wrapper,
      defaultRadius: 2.25,
      targetY: 0.82,
      initialYaw: 0.18,
      update: (_dt, elapsed) => {
        coins.position.y = 0.82 + Math.sin(elapsed * 2.1) * 0.045;
        coins.rotation.y = Math.sin(elapsed * 0.9) * 0.35;
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (spec.kind === 'classic_coupon' || spec.kind === 'premium_coupon') {
    const ticket = buildCouponTicket3D(spec.kind === 'premium_coupon');
    ticket.position.y = 0.88;
    wrapper.add(ticket);
    return {
      group: wrapper,
      defaultRadius: 2.35,
      targetY: 0.88,
      initialYaw: 0.08,
      update: (_dt, elapsed) => {
        ticket.position.y = 0.88 + Math.sin(elapsed * 2.0) * 0.04;
        ticket.rotation.y = -0.22 + Math.sin(elapsed * 1.05) * 0.26;
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (spec.kind === 'rp_card' || spec.kind === 'xp_card') {
    const plaque = buildHexPlaque3D(spec.kind === 'rp_card');
    plaque.position.y = 0.9;
    wrapper.add(plaque);
    return {
      group: wrapper,
      defaultRadius: 2.2,
      targetY: 0.9,
      initialYaw: 0.1,
      update: (_dt, elapsed) => {
        plaque.position.y = 0.9 + Math.sin(elapsed * 2.2) * 0.04;
        plaque.rotation.y = -0.18 + Math.sin(elapsed * 1.1) * 0.32;
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (spec.kind === 'vehicle_skin') {
    const vs = VEHICLE_SKIN_CATALOG.find((v) => v.id === spec.vehicleSkinId);
    const kind: VehicleKind = spec.vehicleKind ?? vs?.preferredVehicleKind ?? 'thar';
    const veh = createVehicleGroup(kind, false, spec.vehicleSkinId);
    const box = computeVisibleBounds(veh.root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxSpan = Math.max(0.5, size.x, size.y, size.z);
    const scale = 2.08 / maxSpan;
    const holder = new THREE.Group();
    veh.root.position.set(-center.x, -box.min.y, -center.z);
    holder.add(veh.root);
    holder.scale.setScalar(scale);
    // Point longest vehicle axis into heroic 3/4 view
    holder.rotation.y = size.z >= size.x ? Math.PI * 0.3 : -Math.PI * 0.18;
    wrapper.add(holder);
    const h = size.y * scale;
    return {
      group: wrapper,
      defaultRadius: 3.15,
      targetY: Math.max(0.42, h * 0.52),
      zoomRadius: 2.15,
      zoomTargetY: Math.max(0.38, h * 0.48),
      initialYaw: 0,
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (spec.kind === 'emote') {
    const creatureId = spec.creatureId ?? 'commando';
    const merged = normalizeEquippedSkins(spec.equippedSkins);
    const arch = getCreatureGlbArchetype(creatureId);
    if (hasCachedCharacterGlbTemplate(arch) && !shouldUseBuiltinRealisticRig(creatureId, merged.xsuit)) {
      const glbBot = new GlbBotAnimator(false, creatureId, merged, textures);
      glbBot.root.visible = true;
      glbBot.setAppearance(creatureId, merged, spec.preferredWeapon ?? 'm416lite', 0, 0, 0, spec.xSuitLevel ?? 1);
      glbBot.update(0.016, {
        speedNorm: 0,
        knocked: false,
        posture: 'stand',
        parachuting: false,
        peekLean: 0,
        activeEmote: spec.emoteId ?? 'fire_attitude',
        emotePhaseSec: 0.25,
        lobbyStance: true,
        timeSec: 0.25,
      });
      wrapper.add(glbBot.root);
      return {
        group: wrapper,
        defaultRadius: 3.05,
        targetY: 0.96,
        zoomRadius: 1.9,
        zoomTargetY: 1.28,
        initialYaw: 0.08,
        update: (dt, elapsed) => {
          glbBot.update(dt, {
            speedNorm: 0,
            knocked: false,
            posture: 'stand',
            parachuting: false,
            peekLean: 0,
            activeEmote: spec.emoteId ?? 'fire_attitude',
            emotePhaseSec: elapsed,
            lobbyStance: true,
            timeSec: elapsed,
          });
        },
        dispose: () => {
          glbBot.dispose();
          disposeObject3D(wrapper);
        },
      };
    }
    void preloadAllGlbTemplates(arch);
    const rig = createOperatorRig('default', creatureId, textures, false);
    rig.setAppearance('default', creatureId, merged);
    rig.setGearLevels(0, 0, 0, false);
    rig.setParachuteOpen(false);
    rig.setTeamMarker(false, false);
    rig.setUnarmed(true);
    rig.setEmote?.(spec.emoteId ?? 'fire_attitude', 0);
    rig.root.traverse((o) => {
      if ((o as THREE.Sprite).isSprite) o.visible = false;
    });
    const box = computeVisibleBounds(rig.root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.2 ? 1.82 / size.y : 1;
    rig.root.scale.setScalar(scale);
    rig.root.position.y = -box.min.y * scale;
    wrapper.add(rig.root);
    return {
      group: wrapper,
      defaultRadius: 3.05,
      targetY: 0.94,
      zoomRadius: 1.9,
      zoomTargetY: 1.24,
      initialYaw: 0.08,
      update: (_dt, elapsed) => {
        rig.setEmote?.(spec.emoteId ?? 'fire_attitude', elapsed);
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  // Skin categories
  const skin = ALL_SKIN_CATALOG.find((s) => s.id === spec.skinId);
  if (!skin || skin.category === 'outfit' || skin.category === 'xsuit' || skin.category === 'pants') {
    const xs = skin?.category === 'xsuit' ? XSUIT_CATALOG.find((x) => x.id === skin.id) : undefined;
    const creatureId = xs?.linkedCreatureId && !spec.creatureId ? xs.linkedCreatureId : spec.creatureId ?? xs?.linkedCreatureId ?? 'commando';
    const merged = normalizeEquippedSkins(spec.equippedSkins);
    if (skin) {
      if (skin.category === 'outfit') {
        merged.outfit = skin.id;
        merged.xsuit = 'xsuit_none';
      } else if (skin.category === 'xsuit') {
        merged.xsuit = skin.id;
      } else if (skin.category === 'pants') {
        merged.pants = skin.id;
        merged.xsuit = 'xsuit_none';
      }
    }
    const isPants = skin?.category === 'pants';
    const isXSuit = skin?.category === 'xsuit' && skin.id !== 'xsuit_none';
    const arch = getCreatureGlbArchetype(creatureId);
    if (hasCachedCharacterGlbTemplate(arch) && !shouldUseBuiltinRealisticRig(creatureId, merged.xsuit)) {
      const glbBot = new GlbBotAnimator(false, creatureId, merged, textures);
      glbBot.root.visible = true;
      glbBot.setAppearance(
        creatureId,
        merged,
        spec.preferredWeapon ?? 'm416lite',
        0,
        0,
        0,
        spec.xSuitLevel ?? 1
      );
      glbBot.update(0.016, {
        speedNorm: 0,
        knocked: false,
        posture: 'stand',
        parachuting: false,
        peekLean: 0,
        lobbyStance: true,
        timeSec: 0.1,
      });
      wrapper.add(glbBot.root);
      return {
        group: wrapper,
        defaultRadius: isPants ? 2.4 : isXSuit ? 3.25 : 2.9,
        targetY: isPants ? 0.6 : 0.98,
        zoomRadius: isPants ? 1.65 : 1.5,
        zoomTargetY: isPants ? 0.56 : 1.48,
        initialYaw: 0.12,
        update: (dt, elapsed) => {
          glbBot.update(dt, {
            speedNorm: 0,
            knocked: false,
            posture: 'stand',
            parachuting: false,
            peekLean: 0,
            lobbyStance: true,
            timeSec: elapsed,
          });
        },
        dispose: () => {
          wrapper.remove(glbBot.root);
          glbBot.dispose();
          disposeObject3D(wrapper);
        },
      };
    }
    void preloadAllGlbTemplates(arch);
    const rig = createOperatorRig('default', creatureId, textures, false);
    if (spec.xSuitLevel) rig.setXSuitLevel?.(spec.xSuitLevel);
    rig.setAppearance('default', creatureId, merged);
    rig.setGearLevels(0, 0, 0, false);
    rig.setParachuteOpen(false);
    rig.setTeamMarker(false, false);
    rig.setUnarmed(false);
    rig.setWeaponVisual(spec.preferredWeapon ?? 'm416lite', { optic: 'red_dot', muzzle: 'compensator' });
    rig.setLobbyPose(true);
    rig.root.traverse((o) => {
      if ((o as THREE.Sprite).isSprite) o.visible = false;
    });

    const box = computeVisibleBounds(rig.root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.2 ? 1.82 / size.y : 1;
    rig.root.scale.setScalar(scale);
    rig.root.position.y = -box.min.y * scale;
    wrapper.add(rig.root);

    let auraRig: ReturnType<typeof buildXSuitAura> | null = null;
    if (skin?.category === 'xsuit' && skin.id !== 'xsuit_none') {
      const xsItem = XSUIT_CATALOG.find((x) => x.id === skin.id);
      if (xsItem) {
        auraRig = buildXSuitAura(xsItem.primaryHex, xsItem.accentHex, xsItem.auraHex, xsItem.wingStyle);
        wrapper.add(auraRig.group);
      }
    } else if (
      skin?.id === 'outfit_rp_valkyrie_bloom' ||
      skin?.id === 'outfit_rp_sovereign_empress_f' ||
      skin?.id === 'outfit_rp_sovereign_lord_m'
    ) {
      const haloMat = new THREE.MeshBasicMaterial({
        color: skin.accentHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      });
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.355, 6), haloMat);
      halo.position.set(0, 1.48, -0.24);
      wrapper.add(halo);
    }

    return {
      group: wrapper,
      defaultRadius: isPants ? 2.45 : auraRig ? 3.3 : 2.95,
      targetY: isPants ? 0.6 : 0.96,
      zoomRadius: isPants ? 1.65 : 1.55,
      zoomTargetY: isPants ? 0.56 : 1.38,
      initialYaw: 0.14,
      update: (_dt, elapsed) => {
        rig.animateStride(0, elapsed);
        if (auraRig) {
          const flap = Math.sin(elapsed * 2.1) * 0.08;
          auraRig.leftWing.rotation.y = flap;
          auraRig.rightWing.rotation.y = -flap;
          auraRig.halo.rotation.z = elapsed * 0.45;
        }
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (skin.category === 'gun') {
    const bundle = createWeaponVisualBundle(false, textures);
    const wId = skin.previewWeaponId ?? spec.preferredWeapon ?? 'm416lite';
    const isSniper = wId === 'kar98k' || wId === 'awm' || wId === 'm24';
    const emissive =
      skin.rarity === 'Mythic' || skin.rarity === 'Conqueror' ? skin.accentHex : null;
    bundle.setWeapon(
      wId,
      { optic: isSniper ? 'scope_6x' : 'red_dot', muzzle: 'compensator' },
      skin.primaryHex,
      skin.accentHex,
      emissive,
      skin.id
    );
    bundle.setVisible(true);
    const box = computeVisibleBounds(bundle.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(0.25, size.x, size.y, size.z);
    const scale = 1.68 / maxDim;
    const holder = new THREE.Group();
    bundle.group.position.set(-center.x, -center.y, -center.z);
    holder.add(bundle.group);
    holder.scale.setScalar(scale);
    // Align longest rifle axis horizontally across frame with slight heroic 3/4 tilt
    holder.rotation.y = size.z >= size.x ? Math.PI * 0.42 : -0.18;
    holder.rotation.z = 0.09;
    holder.rotation.x = 0.06;
    holder.position.y = 0.94;
    wrapper.add(holder);

    // Subtle energy accent bar under Mythic/Conqueror guns
    if (skin.rarity === 'Mythic' || skin.rarity === 'Conqueror') {
      const stripMat = new THREE.MeshBasicMaterial({
        color: RP_RARITY_META[skin.rarity].num,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      });
      const strip = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.49, 48), stripMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.y = 0.56;
      wrapper.add(strip);
    }

    return {
      group: wrapper,
      defaultRadius: 2.35,
      targetY: 0.94,
      zoomRadius: 1.5,
      zoomTargetY: 0.96,
      initialYaw: 0,
      update: (_dt, elapsed) => {
        holder.position.y = 0.94 + Math.sin(elapsed * 1.9) * 0.035;
      },
      dispose: () => {
        bundle.dispose();
        disposeObject3D(wrapper);
      },
    };
  }

  if (skin.category === 'throwable') {
    const mesh = buildThrowableMesh(skin.id);
    mesh.scale.setScalar(1.85);
    mesh.position.y = 0.94;
    wrapper.add(mesh);
    return {
      group: wrapper,
      defaultRadius: 2.15,
      targetY: 0.94,
      zoomRadius: 1.35,
      zoomTargetY: 0.94,
      initialYaw: 0.42,
      update: (_dt, elapsed) => {
        mesh.position.y = 0.94 + Math.sin(elapsed * 2.1) * 0.04;
        mesh.rotation.y = elapsed * 0.72;
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  if (skin.category === 'helmet' || skin.category === 'cap' || skin.category === 'bag') {
    if (skin.id === 'cap_ronin_hat') {
      const hat = buildConicalRoninHat();
      hat.scale.setScalar(1.65);
      hat.position.y = 0.9;
      hat.rotation.set(0.28, 0.35, 0);
      wrapper.add(hat);
      return {
        group: wrapper,
        defaultRadius: 2.2,
        targetY: 0.92,
        initialYaw: 0.2,
        update: (_dt, elapsed) => {
          hat.position.y = 0.9 + Math.sin(elapsed * 1.9) * 0.03;
        },
        dispose: () => disposeObject3D(wrapper),
      };
    }
    const gear = createTacticalGearBundle(false);
    const isHelmet = skin.category === 'helmet';
    const isCap = skin.category === 'cap';
    const isBag = skin.category === 'bag';
    const isSpetsnaz =
      skin.id.includes('spetsnaz') ||
      skin.id.includes('lv3') ||
      skin.id.includes('glacier') ||
      skin.id.includes('sovereign') ||
      skin.id.includes('conqueror') ||
      skin.id.includes('bone');
    gear.setGear({
      helmetLevel: isHelmet ? 3 : 0,
      bagLevel: isBag ? 3 : 0,
      helmetHex: skin.primaryHex,
      capHex: skin.primaryHex,
      bagHex: skin.primaryHex,
      accentHex: skin.accentHex,
      showCap: isCap,
      spetsnaz: isSpetsnaz,
      strapHex: isBag ? (skin.id === 'bag_ranger' ? 0x0c5b91 : skin.primaryHex) : undefined,
      showStraps: isBag,
    });
    const anchor = isBag ? gear.backAnchor : gear.headAnchor;

    if (
      isHelmet &&
      (skin.id === 'helm_rp_valkyrie_crown' ||
        skin.id === 'helm_royal_spiti' ||
        skin.id === 'helm_rp_sovereign_helm')
    ) {
      const crestMat = new THREE.MeshStandardMaterial({
        color: skin.accentHex,
        metalness: 0.92,
        roughness: 0.16,
        emissive: skin.accentHex,
        emissiveIntensity: 0.25,
      });
      const diadem = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), crestMat);
      diadem.position.set(0, 0.135, 0.1);
      diadem.rotation.x = 0.28;
      anchor.add(diadem);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.08), crestMat);
        wing.position.set(sx * 0.138, 0.09, -0.01);
        wing.rotation.set(-0.35, sx * 0.2, sx * -0.25);
        anchor.add(wing);
      }
    }

    const box = computeVisibleBounds(anchor);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(0.18, size.x, size.y, size.z);
    const scale = 1.02 / maxDim;
    const holder = new THREE.Group();
    anchor.position.set(-center.x, -center.y, -center.z);
    holder.add(anchor);
    holder.scale.setScalar(scale);
    holder.rotation.y = isBag ? Math.PI * 0.85 : 0.36;
    holder.position.y = 0.9;
    wrapper.add(holder);

    return {
      group: wrapper,
      defaultRadius: 2.25,
      targetY: 0.9,
      zoomRadius: 1.45,
      zoomTargetY: 0.92,
      initialYaw: 0,
      update: (_dt, elapsed) => {
        holder.position.y = 0.9 + Math.sin(elapsed * 2.0) * 0.035;
      },
      dispose: () => {
        gear.dispose();
        disposeObject3D(wrapper);
      },
    };
  }

  if (skin.category === 'parachute') {
    const chute = buildParachute3D(skin);
    chute.scale.setScalar(0.95);
    chute.position.y = 0.96;
    chute.rotation.set(0.16, 0.32, 0);
    wrapper.add(chute);
    return {
      group: wrapper,
      defaultRadius: 2.65,
      targetY: 0.96,
      zoomRadius: 1.85,
      zoomTargetY: 1.0,
      initialYaw: 0,
      update: (_dt, elapsed) => {
        chute.position.y = 0.96 + Math.sin(elapsed * 1.7) * 0.045;
        chute.rotation.z = Math.sin(elapsed * 1.2) * 0.06;
      },
      dispose: () => disposeObject3D(wrapper),
    };
  }

  // Drop plane
  const plane = createCargoPlaneGroup(false, textures);
  plane.setPlaneSkin(skin.id);
  const box = computeVisibleBounds(plane.group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.5, size.x, size.y, size.z);
  const scale = 1.92 / maxDim;
  const holder = new THREE.Group();
  plane.group.position.set(-center.x, -center.y, -center.z);
  holder.add(plane.group);
  holder.scale.setScalar(scale);
  holder.rotation.set(0.12, Math.PI * 0.28, -0.1);
  holder.position.y = 0.96;
  wrapper.add(holder);
  return {
    group: wrapper,
    defaultRadius: 2.65,
    targetY: 0.96,
    zoomRadius: 1.85,
    zoomTargetY: 0.96,
    initialYaw: 0,
    update: (dt, elapsed) => {
      for (const p of plane.propellers) p.rotation.z += dt * 18;
      holder.position.y = 0.96 + Math.sin(elapsed * 1.8) * 0.035;
    },
    dispose: () => disposeObject3D(wrapper),
  };
}

// =========================================================================
// SINGLE POOLED OFFSCREEN STUDIO THUMBNAIL RENDERER (1 WebGL context max)
// =========================================================================
const thumbCache = new Map<string, string>();
const inflightMap = new Map<string, Promise<string>>();

interface ThumbJob {
  key: string;
  spec: RewardVisualSpec;
  resolve: (url: string) => void;
}

const thumbQueue: ThumbJob[] = [];
let queueRunning = false;
let bakerFailed = false;

interface ThumbBaker {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget;
  rimLight: THREE.DirectionalLight;
}

let baker: ThumbBaker | null = null;

function ensureBaker(): ThumbBaker | null {
  if (bakerFailed) return null;
  if (baker) return baker;
  try {
    const canvas = document.createElement('canvas');
    const initSize = cachedSoftwareGl ? 112 : 160;
    canvas.width = initSize;
    canvas.height = initSize;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !cachedSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    const isSoft = isSoftwareWebGL(renderer.getContext());
    const finalSize = isSoft ? 112 : 160;
    renderer.setPixelRatio(1);
    renderer.setSize(finalSize, finalSize, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      baker = null;
      bakerFailed = true;
    });

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studioEnv = createBalancedStudioEnvScene();
    const envRT = pmrem.fromScene(studioEnv, 0.04);
    studioEnv.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material.dispose();
      }
    });
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.88;

    const hemi = new THREE.HemisphereLight(0xeef2f7, 0x334155, 0.58);
    const key = new THREE.DirectionalLight(0xfff0d4, 1.75);
    key.position.set(2.4, 3.6, 3.2);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-2.6, 2.2, -2.4);
    const fill = new THREE.DirectionalLight(0xdbeafe, 0.52);
    fill.position.set(-1.6, 0.4, 2.5);
    scene.add(hemi, key, rim, fill);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    baker = { renderer, scene, camera, pmrem, envRT, rimLight: rim };
    return baker;
  } catch {
    bakerFailed = true;
    return null;
  }
}

function renderOneThumb(spec: RewardVisualSpec): string {
  const b = ensureBaker();
  if (!b) return '';
  let built: BuiltRewardModel | null = null;
  try {
    built = buildRewardModel3D(spec);
    if (built.initialYaw) built.group.rotation.y = built.initialYaw;
    b.scene.add(built.group);

    // Tint rim light gently by rarity
    const rarityHex = spec.rarity ? RP_RARITY_META[spec.rarity].num : 0x38bdf8;
    b.rimLight.color.setHex(rarityHex);

    // Re-frame slightly tighter for square thumbnail crispness
    const dist = built.defaultRadius * 0.92;
    const isOperator =
      spec.kind === 'emote' ||
      (spec.kind === 'skin' &&
        (() => {
          const s = ALL_SKIN_CATALOG.find((x) => x.id === spec.skinId);
          return !s || s.category === 'outfit' || s.category === 'xsuit';
        })());
    const targetY = isOperator ? built.targetY + 0.08 : built.targetY;
    b.camera.position.set(dist * 0.16, targetY + dist * 0.14, dist);
    b.camera.lookAt(0, targetY, 0);
    b.renderer.clear(true, true, true);
    b.renderer.render(b.scene, b.camera);
    const url = b.renderer.domElement.toDataURL('image/png');
    return url.length > 64 ? url : '';
  } catch {
    return '';
  } finally {
    if (built) {
      b.scene.remove(built.group);
      built.dispose();
    }
  }
}

function pumpThumbQueue(): void {
  if (thumbQueue.length === 0) {
    queueRunning = false;
    return;
  }
  queueRunning = true;
  const run = () => {
    const batchSize = cachedSoftwareGl ? 1 : 4;
    for (let i = 0; i < batchSize && thumbQueue.length > 0; i++) {
      const job = thumbQueue.shift();
      if (!job) break;
      const existing = thumbCache.get(job.key);
      if (existing !== undefined) {
        job.resolve(existing);
      } else {
        const url = renderOneThumb(job.spec);
        thumbCache.set(job.key, url);
        job.resolve(url);
      }
    }
    if (thumbQueue.length > 0) {
      if (cachedSoftwareGl) {
        window.setTimeout(pumpThumbQueue, 12);
      } else {
        window.requestAnimationFrame(pumpThumbQueue);
      }
    } else {
      queueRunning = false;
    }
  };
  if (cachedSoftwareGl) {
    window.setTimeout(run, 8);
  } else {
    window.requestAnimationFrame(run);
  }
}

export function getCachedRewardThumbnail(key: string): string | undefined {
  return thumbCache.get(key);
}

export function cancelRewardThumbnail(key: string): void {
  const idx = thumbQueue.findIndex((j) => j.key === key);
  if (idx >= 0) {
    thumbQueue.splice(idx, 1);
    inflightMap.delete(key);
  }
}

export function requestRewardThumbnail(
  key: string,
  spec: RewardVisualSpec,
  priority = false
): Promise<string> {
  const cached = thumbCache.get(key);
  if (cached !== undefined) return Promise.resolve(cached);
  const inflight = inflightMap.get(key);
  if (inflight) {
    if (priority) {
      const idx = thumbQueue.findIndex((j) => j.key === key);
      if (idx > 0) {
        const [job] = thumbQueue.splice(idx, 1);
        thumbQueue.unshift(job);
      }
    }
    return inflight;
  }
  if (bakerFailed) return Promise.resolve('');

  const p = new Promise<string>((resolve) => {
    const job: ThumbJob = {
      key,
      spec,
      resolve: (url) => {
        inflightMap.delete(key);
        resolve(url);
      },
    };
    if (priority) thumbQueue.unshift(job);
    else thumbQueue.push(job);
    if (!queueRunning) pumpThumbQueue();
  });
  inflightMap.set(key, p);
  return p;
}

export function formatSkinColor(hex?: number, fallback = '#64748b'): string {
  return typeof hex === 'number' ? hexToCss(hex) : fallback;
}

// Clear cached thumbnail images when real GLB templates finish loading so portraits upgrade from placeholders
let glbThumbListenerBound = false;
if (typeof window !== 'undefined' && !glbThumbListenerBound) {
  glbThumbListenerBound = true;
  onGlbTemplatesReady(() => {
    for (const key of Array.from(thumbCache.keys())) {
      if (/outfit|xsuit|pants|emote|pet/i.test(key)) {
        thumbCache.delete(key);
      }
    }
  });
}
