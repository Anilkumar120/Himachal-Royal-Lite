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
    primary: 0xa67c22,
    secondary: 0x15275c,
    trim: 0xe6bc4e,
    glow: 0xf5b942,
    glowAlt: 0x3ec6ff,
    cloth: 0xebe5d8,
    spirit: 'falcon',
    crown: 'nemes',
    maskColor: 0xf2eee4,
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
    hairColor: 0x73e848,
    hairEmissive: 0x2ea824,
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
        const texKeys = ['map', 'alphaMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap'] as const;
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

  const metalTrimMat = new THREE.MeshStandardMaterial({
    color: pal.trim,
    metalness: 0.88,
    roughness: 0.24,
    emissive: pal.trim,
    emissiveIntensity: 0.02 + lv * 0.015,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    metalness: xsuitId === 'xsuit_verdant' ? 0.28 : 0.78,
    roughness: xsuitId === 'xsuit_verdant' ? 0.34 : 0.28,
  });
  const accentPlateMat = new THREE.MeshStandardMaterial({
    color: pal.secondary,
    metalness: 0.62,
    roughness: 0.3,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: pal.cloth,
    metalness: 0.14,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: pal.glow,
    emissiveIntensity: 1.8 + lv * 0.35,
    roughness: 0.15,
    metalness: 0.1,
  });
  const glowAltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: pal.glowAlt,
    emissiveIntensity: 1.4 + lv * 0.25,
    roughness: 0.18,
    metalness: 0.15,
  });

  // --- 1. Sculpted Chest Cuirass & Glowing Core ---
  // Note: upperBody origin in characters.ts is at waist (y=0.91); chest center ~y=0.38, shoulders ~y=0.525, head center ~y=0.824.
  const cuirass = new THREE.Group();
  cuirass.position.set(0, 0.36, 0);
  group.add(cuirass);

  const chestGeo = new THREE.CylinderGeometry(0.185, 0.142, 0.34, 12, 1, false, -Math.PI * 0.44, Math.PI * 0.88);
  const chestPlate = new THREE.Mesh(chestGeo, plateMat);
  chestPlate.scale.set(1.08, 1, 0.80);
  chestPlate.position.set(0, 0.04, 0.022);
  chestPlate.castShadow = castShadow;
  cuirass.add(chestPlate);

  // V-shaped ornate gold collar / gorget
  const collarTorus = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.022, 8, 20, Math.PI * 1.2), metalTrimMat);
  collarTorus.rotation.x = Math.PI * 0.62;
  collarTorus.rotation.z = -Math.PI * 0.1;
  collarTorus.position.set(0, 0.215, 0.036);
  cuirass.add(collarTorus);

  // Dark obsidian under-armor waist & rib contrast plates for Pharaoh/Armored X-Suits
  if (xsuitId !== 'xsuit_verdant') {
    const underMat = new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.45, roughness: 0.52 });
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.140, 0.16, 12), underMat);
    abdomen.scale.set(1.06, 1, 0.82);
    abdomen.position.set(0, -0.17, 0.008);
    cuirass.add(abdomen);
  }

  // Chevron trim plates across sternum
  for (let i = 0; i < 3; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 - i * 0.048, 0.026, 0.034),
      i === 1 ? metalTrimMat : accentPlateMat,
    );
    bar.position.set(0, 0.12 - i * 0.068, 0.154 - i * 0.008);
    cuirass.add(bar);
  }

  // Chest reactor gem
  const reactorFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), metalTrimMat);
  reactorFrame.scale.set(1.0, 1.35, 0.45);
  reactorFrame.position.set(0, 0.08, 0.165);
  cuirass.add(reactorFrame);

  const reactorCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), glowMat);
  reactorCore.scale.set(0.95, 1.25, 0.55);
  reactorCore.position.set(0, 0.08, 0.174);
  cuirass.add(reactorCore);

  // Back spine armor crest
  const backCrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.30, 0.055), plateMat);
  backCrest.position.set(0, 0.05, -0.145);
  cuirass.add(backCrest);
  const backGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), glowAltMat);
  backGem.scale.set(0.85, 1.5, 0.5);
  backGem.position.set(0, 0.10, -0.178);
  cuirass.add(backGem);

  // Ornate belt buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.164, 0.072, 16), metalTrimMat);
  belt.scale.set(1.08, 1, 0.82);
  belt.position.set(0, -0.30, 0.0);
  cuirass.add(belt);
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), glowMat);
  buckle.scale.set(1.05, 1.15, 0.45);
  buckle.position.set(0, -0.30, 0.142);
  cuirass.add(buckle);

  // --- 2. Sculpted Layered Pauldrons ---
  const pauldronScale = 0.88 + lv * 0.055;
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.215, 0.545, 0.004);
    pGroup.scale.setScalar(pauldronScale);
    group.add(pGroup);

    if (xsuitId === 'xsuit_verdant' && side === -1) {
      // Verdant Sylvan: delicate golden vine strap on right shoulder (screen left) + white feathered mantle on left shoulder (side === +1)
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 6, 16, Math.PI), metalTrimMat);
      strap.rotation.z = Math.PI * 0.1;
      strap.position.set(0.02, 0.01, 0);
      pGroup.add(strap);
      const leaf = new THREE.Mesh(makeWingBladeGeometry(0.16, 0.055, 0.04), glowMat);
      leaf.rotation.y = Math.PI * 0.5;
      leaf.rotation.z = 0.45;
      pGroup.add(leaf);
    } else if (xsuitId === 'xsuit_verdant' && side === 1) {
      // Layered luminous white feathered left shoulder mantle (matches Image 3!)
      const featherMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.38,
        metalness: 0.08,
        emissive: 0xdff5ea,
        emissiveIntensity: 0.18,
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
      // Swept regal multi-tier armored pauldron
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        plateMat,
      );
      dome.scale.set(1.25, 0.85, 1.05);
      dome.rotation.z = -side * 0.26;
      dome.castShadow = castShadow;
      pGroup.add(dome);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 6, 16), metalTrimMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.rotation.y = -side * 0.25;
      rim.scale.set(1.22, 1.02, 1);
      rim.position.y = -0.01;
      pGroup.add(rim);

      const winglet = new THREE.Mesh(makeWingBladeGeometry(0.19, 0.065, 0.09), metalTrimMat);
      winglet.scale.x = side;
      winglet.position.set(side * 0.03, 0.06, -0.01);
      winglet.rotation.y = -side * 0.25;
      pGroup.add(winglet);

      const inlay = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), glowAltMat);
      inlay.position.set(side * 0.09, 0.035, 0.075);
      pGroup.add(inlay);

      if (lv >= 3) {
        const tier2 = new THREE.Mesh(makeWingBladeGeometry(0.24, 0.055, 0.14), accentPlateMat);
        tier2.scale.x = side;
        tier2.position.set(side * 0.02, 0.09, -0.04);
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
  }

  const frontPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.145, 0.50),
    xsuitId === 'xsuit_pharaoh' ? accentPlateMat : clothMat,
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

  const tassetCount = xsuitId === 'xsuit_verdant' ? 6 : 4;
  for (let i = 0; i < tassetCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.135, xsuitId === 'xsuit_verdant' ? 0.46 + rank * 0.05 : 0.44),
      rank === 0 ? kiltMat : xsuitId === 'xsuit_pharaoh' ? kiltMat : plateMat,
    );
    const angle = side * (0.48 + rank * 0.58);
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
    // Golden Pharaoh Nemes headdress + cobra uraeus + white/gold sculpted face mask (phi = PI/2 faces +Z in Three.js!)
    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 18, 14, Math.PI * 0.08, Math.PI * 0.84, 0.16, Math.PI * 0.80),
      new THREE.MeshStandardMaterial({
        color: pal.maskColor ?? 0xf2eee4,
        metalness: 0.18,
        roughness: 0.28,
        side: THREE.DoubleSide,
      }),
    );
    mask.scale.set(0.86, 1.12, 0.98);
    mask.position.set(0, -0.004, 0.008);
    headCrown.add(mask);

    // Sculpted gold cheek-contour & nose bridge ridge
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x0e1526, metalness: 0.55, roughness: 0.28 });
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.068, 0.026), metalTrimMat);
    noseBridge.position.set(0, 0.004, 0.132);
    headCrown.add(noseBridge);

    // Sculpted gold chin guard & brow
    const chin = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.088, 6), metalTrimMat);
    chin.rotation.x = Math.PI;
    chin.position.set(0, -0.132, 0.098);
    headCrown.add(chin);

    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.022, 8, 22, Math.PI * 1.1), metalTrimMat);
    brow.rotation.x = Math.PI * 0.45;
    brow.rotation.z = -Math.PI * 0.05;
    brow.position.set(0, 0.068, 0.014);
    headCrown.add(brow);

    // Angled dark lapis kohl eye-slits + glowing azure eyes
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.018), visorMat);
      socket.position.set(side * 0.044, 0.022, 0.124);
      socket.rotation.set(0, side * 0.22, side * 0.24);
      headCrown.add(socket);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.011, 0.012), glowAltMat);
      eye.position.set(side * 0.044, 0.022, 0.134);
      eye.rotation.set(0, side * 0.22, side * 0.24);
      headCrown.add(eye);

      // Swept gold & lapis Nemes lappets flaring beside cheeks
      const flap = new THREE.Mesh(makeWingBladeGeometry(0.24, 0.12, -0.22), accentPlateMat);
      flap.scale.x = side;
      flap.position.set(side * 0.06, 0.09, -0.01);
      flap.rotation.y = side * 0.22;
      headCrown.add(flap);

      const stripe = new THREE.Mesh(makeWingBladeGeometry(0.22, 0.038, -0.16), metalTrimMat);
      stripe.scale.x = side;
      stripe.position.set(side * 0.07, 0.095, 0.01);
      headCrown.add(stripe);
    }

    // Domed crown & golden cobra uraeus crest
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      metalTrimMat,
    );
    dome.position.set(0, 0.04, -0.008);
    headCrown.add(dome);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.17, 6), metalTrimMat);
    crest.position.set(0, 0.19, 0.065);
    crest.rotation.x = 0.2;
    headCrown.add(crest);
    const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), glowAltMat);
    crestGem.position.set(0, 0.16, 0.098);
    headCrown.add(crestGem);
  } else if (pal.crown === 'antler') {
    // Verdant Sylvan luminous emerald antler diadem + pearl circlet (Image 3!)
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.012, 8, 24), metalTrimMat);
    circlet.rotation.x = Math.PI * 0.48;
    circlet.position.set(0, 0.065, 0.005);
    headCrown.add(circlet);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), glowMat);
    gem.position.set(0, 0.065, 0.128);
    headCrown.add(gem);

    const antlerMat = new THREE.MeshStandardMaterial({
      color: 0xd8fff0,
      emissive: 0x52ff9c,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.25,
    });
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.065, 0.095, 0.02),
        new THREE.Vector3(side * 0.125, 0.19, -0.01),
        new THREE.Vector3(side * 0.175, 0.30, -0.02),
        new THREE.Vector3(side * 0.145, 0.39, 0.01),
      ]);
      headCrown.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.013, 6, false), antlerMat));

      const tine1 = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.10, 5), antlerMat);
      tine1.position.set(side * 0.10, 0.23, 0.04);
      tine1.rotation.set(0.45, 0, -side * 0.35);
      headCrown.add(tine1);

      const tine2 = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.085, 5), antlerMat);
      tine2.position.set(side * 0.19, 0.33, -0.01);
      tine2.rotation.z = -side * 0.65;
      headCrown.add(tine2);
    }

    // Flowing luminous emerald hair locks framing shoulders (matches Image 3!)
    const hairMat = new THREE.MeshStandardMaterial({
      color: pal.hairColor ?? 0x73e848,
      emissive: pal.hairEmissive ?? 0x2ea824,
      emissiveIntensity: 0.52,
      roughness: 0.36,
      metalness: 0.08,
    });
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), hairMat);
    hairBack.scale.set(1.08, 1.45, 0.92);
    hairBack.position.set(0, -0.03, -0.065);
    headCrown.add(hairBack);

    for (const side of [-1, 1]) {
      const braidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.10, 0.06, 0.02),
        new THREE.Vector3(side * 0.13, -0.08, 0.05),
        new THREE.Vector3(side * 0.11, -0.25, 0.07),
        new THREE.Vector3(side * 0.09, -0.40, 0.06),
      ]);
      headCrown.add(new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 12, 0.028, 7, false), hairMat));
    }
    const waveBack = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.44, 10), hairMat);
    waveBack.rotation.x = Math.PI;
    waveBack.position.set(0, -0.26, -0.095);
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

  // --- 5. Articulated Multi-Blade 3D Wings (scales subtly Lv.1 -> majestic Lv.5) ---
  const wingLeftPivot = new THREE.Group();
  const wingRightPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.09, 0.48, -0.155);
  wingRightPivot.position.set(0.09, 0.48, -0.155);
  group.add(wingLeftPivot, wingRightPivot);

  const bladeCount = xsuitId === 'xsuit_verdant' ? (lv >= 4 ? 2 : 0) : lv >= 4 ? 6 : lv >= 2 ? 4 : 2;
  const wingScale = xsuitId === 'xsuit_verdant' ? 0.48 + lv * 0.06 : 0.62 + lv * 0.14;
  for (let b = 0; b < bladeCount; b++) {
    const t = bladeCount > 1 ? b / (bladeCount - 1) : 0;
    const len = (0.58 - t * 0.20) * wingScale;
    const wid = 0.10 - t * 0.022;
    const mat = b % 2 === 0 ? metalTrimMat : glowMat;
    const geo = makeWingBladeGeometry(len, wid, 0.18 - t * 0.22);

    const wR = new THREE.Mesh(geo, mat);
    wR.position.set(0, 0.06 - t * 0.14, 0);
    wR.rotation.set(0.08, -0.35 - t * 0.08, 0.42 - t * 0.82);
    wingRightPivot.add(wR);

    const wL = new THREE.Mesh(geo, mat);
    wL.scale.x = -1;
    wL.position.set(0, 0.06 - t * 0.14, 0);
    wL.rotation.set(0.08, 0.35 + t * 0.08, -(0.42 - t * 0.82));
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
    opacity: xsuitId === 'xsuit_pharaoh' ? (lv >= 3 ? 0.30 : 0.16) : lv >= 3 ? 0.40 : 0.20,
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
