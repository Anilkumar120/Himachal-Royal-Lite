import * as THREE from 'three';
import stageGarageUrl from '../assets/images/stage_garage_1797585497757.jpg';
import stageGoldenUrl from '../assets/images/stage_golden_waterfall_1797585463891.jpg';
import stageTwilightUrl from '../assets/images/stage_twilight_citadel_1797585495907.jpg';
import stageVerdantUrl from '../assets/images/stage_verdant_shrine_1797585464152.jpg';

export type LobbyStageThemeId =
  | 'golden_waterfall'
  | 'twilight_citadel'
  | 'verdant_shrine'
  | 'alpine_station'
  | 'himachal_ridge';

export type LobbyStageMode = 'lobby' | 'garage' | 'hangar' | 'xsuit_forge';

/**
 * Physically calibrated studio/sky PMREM environment scene replacing Three.js RoomEnvironment.
 * Avoids RoomEnvironment's extreme 100-intensity overhead panel that blows out car hoods,
 * dark vents, and metallic X-Suit halos to solid white at grazing angles while preserving
 * crisp dark-vs-bright specular contrast on clearcoat paint, chrome, and antique gold.
 */
export function createBalancedStudioEnvScene(): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x1e2836);

  // Outer enclosure with gradient contrast (no giant 900-intensity point light)
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(28, 18, 28),
    new THREE.MeshBasicMaterial({ color: 0x222c3a, side: THREE.BackSide })
  );
  room.position.y = 6.5;
  env.add(room);

  // Dark matte ground bounce so car sills, tires & boots hold rich grounded contrast
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({ color: 0x161412 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.4;
  env.add(floor);

  // Horizon atmospheric bounce band
  const horizonBand = new THREE.Mesh(
    new THREE.CylinderGeometry(13.5, 13.5, 3.2, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x566b85, side: THREE.BackSide })
  );
  horizonBand.position.y = 1.6;
  env.add(horizonBand);

  const addSoftbox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    lookAtY = 1.0
  ) => {
    const c = new THREE.Color(colorHex).multiplyScalar(intensity);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, lookAtY, 0);
    env.add(panel);
  };

  // Controlled overhead automotive lightbar (sleek clearcoat reflections without white blowout)
  addSoftbox(0, 12.2, 0.8, 10.0, 2.2, 0xfff6e8, 2.6, 0);
  // Warm key softbox (3/4 front-right)
  addSoftbox(9.5, 6.2, 7.5, 6.2, 4.4, 0xffe6c2, 2.4, 1.0);
  // Cool sky fill softbox (front-left)
  addSoftbox(-9.8, 5.4, 5.8, 6.8, 4.6, 0xb6d8ff, 2.0, 1.0);
  // Rear rim reflection strip for crisp car & armor edge separation
  addSoftbox(-2.0, 6.0, -10.5, 8.5, 2.4, 0xffd7a3, 2.2, 1.2);
  // Subtle opposite dark side panel band keeps reflections sculpted and metallic
  const darkBaffle = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 5),
    new THREE.MeshBasicMaterial({ color: 0x0a0d12, side: THREE.DoubleSide })
  );
  darkBaffle.position.set(11.5, 3.2, -3.5);
  darkBaffle.lookAt(0, 1.0, 0);
  env.add(darkBaffle);

  return env;
}

export interface LobbyEnvironmentRig {
  group: THREE.Group;
  setTheme: (theme: LobbyStageThemeId) => void;
  setStageMode: (mode: LobbyStageMode) => void;
  setAccentColor: (hex: string | number) => void;
  usesOpaqueBackdrop: () => boolean;
  isUsingBackdropPlate: () => boolean;
  getBackdropTexture: () => THREE.Texture | null;
  getTurntable: () => THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function disposeHierarchy(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((o) => {
    const anyO = o as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (anyO.geometry && !geos.has(anyO.geometry)) {
      geos.add(anyO.geometry);
      anyO.geometry.dispose();
    }
    const ms = Array.isArray(anyO.material) ? anyO.material : anyO.material ? [anyO.material] : [];
    for (const m of ms) {
      if (m && !mats.has(m)) {
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const k of ['map', 'alphaMap', 'emissiveMap', 'roughnessMap', 'bumpMap']) {
          const t = rec[k];
          if (t instanceof THREE.Texture) t.dispose();
        }
        m.dispose();
      }
    }
  });
}

function createSkyPanoramaTexture(theme: Exclude<LobbyStageThemeId, 'himachal_ridge'>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (theme === 'golden_waterfall') {
      grad.addColorStop(0.0, '#c87324');
      grad.addColorStop(0.26, '#e29e47');
      grad.addColorStop(0.48, '#f5cc82');
      grad.addColorStop(0.66, '#b8743a');
      grad.addColorStop(1.0, '#542f15');
    } else if (theme === 'twilight_citadel') {
      grad.addColorStop(0.0, '#12192e');
      grad.addColorStop(0.32, '#222f4d');
      grad.addColorStop(0.52, '#3d4c6b');
      grad.addColorStop(0.70, '#2a2233');
      grad.addColorStop(1.0, '#111018');
    } else if (theme === 'verdant_shrine') {
      grad.addColorStop(0.0, '#0f283b');
      grad.addColorStop(0.30, '#1f4f66');
      grad.addColorStop(0.52, '#5c919e');
      grad.addColorStop(0.68, '#8dbab5');
      grad.addColorStop(1.0, '#243d3d');
    } else {
      // alpine_station daylight crisp sky
      grad.addColorStop(0.0, '#4a8fd6');
      grad.addColorStop(0.35, '#8ec2f0');
      grad.addColorStop(0.55, '#dceeff');
      grad.addColorStop(0.72, '#a8b7c4');
      grad.addColorStop(1.0, '#5d6670');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Soft clouds / sun glow
    if (theme === 'golden_waterfall' || theme === 'alpine_station') {
      const sunX = theme === 'golden_waterfall' ? 260 : 720;
      const sunY = theme === 'golden_waterfall' ? 195 : 145;
      const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
      sg.addColorStop(0, 'rgba(255,250,230,0.95)');
      sg.addColorStop(0.35, 'rgba(255,220,150,0.42)');
      sg.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 1024, 512);
    }

    // Distant layered mountain ridges across horizon (y ~ 260..360)
    const ridgeColors =
      theme === 'golden_waterfall'
        ? ['#c78a52', '#a86b3a', '#875029']
        : theme === 'twilight_citadel'
          ? ['#2a3652', '#1d253b', '#141926']
          : theme === 'verdant_shrine'
            ? ['#4d7c85', '#345e66', '#214247']
            : ['#89a6bf', '#69859e', '#4f6578'];
    ridgeColors.forEach((col, layer) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 512);
      const baseY = 265 + layer * 26;
      const amp = 68 - layer * 14;
      for (let x = 0; x <= 1024; x += 16) {
        const a = (x / 1024) * Math.PI * 2;
        const h =
          Math.sin(a * (3 + layer) + layer * 1.4) * amp * 0.55 +
          Math.cos(a * (7 + layer * 2) - layer) * amp * 0.35 +
          Math.abs(Math.sin(a * 5 + layer * 2.3)) * amp * 0.3;
        ctx.lineTo(x, baseY - h);
      }
      ctx.lineTo(1024, 512);
      ctx.closePath();
      ctx.fill();
    });

    // Subtle crimson horizon glow in twilight_citadel
    if (theme === 'twilight_citadel') {
      const cg = ctx.createRadialGradient(256, 210, 12, 256, 210, 190);
      cg.addColorStop(0, 'rgba(255,60,82,0.72)');
      cg.addColorStop(0.5, 'rgba(180,25,45,0.24)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, 1024, 512);
    }

    // Subtle twinkling stars on dark themes
    if (theme === 'twilight_citadel' || theme === 'verdant_shrine') {
      ctx.fillStyle = 'rgba(235,250,255,0.68)';
      for (let i = 0; i < 120; i++) {
        const sx = (i * 197) % 1024;
        const sy = (i * 83) % 185;
        const sr = (i % 3 === 0 ? 1.8 : 1.0);
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

function createFlagstoneFloorTexture(
  baseHex: string,
  mortarHex: string,
  warmHex: string,
  withPetals = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = mortarHex;
    ctx.fillRect(0, 0, 512, 512);
    const rows = 12;
    const cols = 6;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off + 2;
        const y = r * rh + 2;
        const h = (r * 37 + col * 73) & 15;
        ctx.fillStyle = h > 10 ? warmHex : baseHex;
        ctx.fillRect(x, y, cw - 4, rh - 4);
        // Subtle shade variation per slab
        ctx.fillStyle = h < 5 ? 'rgba(0,0,0,0.12)' : h > 12 ? 'rgba(255,215,165,0.08)' : 'rgba(0,0,0,0.04)';
        ctx.fillRect(x, y, cw - 4, rh - 4);
        // Soft weathered top bevel
        ctx.fillStyle = 'rgba(255,240,215,0.08)';
        ctx.fillRect(x + 2, y + 1, cw - 8, 3);
      }
    }
    // Fine surface stone grit speckles
    for (let i = 0; i < 650; i++) {
      const sx = (i * 193) % 512;
      const sy = (i * 317) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(25,12,4,0.12)' : 'rgba(255,220,175,0.09)';
      ctx.fillRect(sx, sy, 2 + (i % 3), 2);
    }
    // Scattered fallen sakura petals
    if (withPetals) {
      for (let i = 0; i < 110; i++) {
        const px = (i * 149 + 23) % 512;
        const py = (i * 271 + 41) % 512;
        const ang = (i * 1.17) % Math.PI;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,220,232,0.82)' : 'rgba(244,148,178,0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2 + (i % 2), 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createCliffRockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#9e6234');
    g.addColorStop(0.28, '#7c4823');
    g.addColorStop(0.62, '#5c3418');
    g.addColorStop(1.0, '#3b200e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    // Horizontal sedimentary strata
    for (let y = 0; y < 512; y += 10) {
      const a = 0.06 + ((y * 29) % 100) / 100 * 0.14;
      ctx.fillStyle = y % 20 === 0 ? `rgba(28,12,4,${a})` : `rgba(220,150,82,${a * 0.7})`;
      ctx.fillRect(0, y, 512, 4 + (y % 6));
    }
    // Vertical carved canyon fissure shadows
    for (let x = 0; x < 512; x += 28) {
      ctx.fillStyle = `rgba(24,10,3,${0.08 + ((x * 13) % 7) * 0.03})`;
      ctx.fillRect(x, 0, 4 + (x % 9), 512);
    }
    // Soft sunlit cliff ledge rim highlights
    for (let i = 0; i < 42; i++) {
      const lx = (i * 113) % 512;
      const ly = (i * 179) % 480;
      ctx.fillStyle = 'rgba(242,188,120,0.16)';
      ctx.fillRect(lx, ly, 36 + (i % 48), 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSoftMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    const puffs: Array<[number, number, number, number, number]> = [
      [256, 150, 220, 90, 0.55],
      [150, 165, 140, 75, 0.42],
      [365, 162, 145, 78, 0.42],
      [256, 115, 160, 70, 0.34],
    ];
    for (const [x, y, rx, ry, a] of puffs) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      const rg = ctx.createRadialGradient(0, 0, 10, 0, 0, rx);
      rg.addColorStop(0, `rgba(255,232,196,${a})`);
      rg.addColorStop(0.55, `rgba(245,204,154,${a * 0.45})`);
      rg.addColorStop(1, 'rgba(245,204,154,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSakuraClusterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    // Delicate dark twigs radiating behind blossoms
    ctx.strokeStyle = 'rgba(72,34,20,0.85)';
    ctx.lineWidth = 3;
    for (let t = 0; t < 5; t++) {
      const a = (t / 5) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 68);
      ctx.stroke();
    }
    const palette = ['#f4729b', '#fb9ab8', '#e2537f', '#fcc5d6', '#d64572', '#ffe0ea'];
    // Paint 54 layered crisp 5-petal sakura blossoms
    for (let i = 0; i < 54; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt(i / 54) * 96;
      const bx = 128 + Math.cos(a) * dist;
      const by = 128 + Math.sin(a) * dist * 0.78;
      const pr = 7 + ((i * 7) % 8);
      const col = palette[i % palette.length];
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a);
      ctx.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -pr * 0.58, pr * 0.36, pr * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = i % 2 === 0 ? '#a81c4a' : '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, pr * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunicPedestalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3d372e';
    ctx.fillRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;
    const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 250);
    g.addColorStop(0, '#6b5b43');
    g.addColorStop(0.55, '#463c2f');
    g.addColorStop(1, '#26241f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    const radii = [232, 205, 165, 128, 76];
    for (const r of radii) {
      ctx.strokeStyle = r === 205 || r === 128 ? '#d4b062' : '#8c7648';
      ctx.lineWidth = r === 205 ? 6 : 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 24; i++) {
      ctx.rotate((Math.PI * 2) / 24);
      ctx.strokeStyle = i % 2 === 0 ? '#d9ba71' : '#73613c';
      ctx.lineWidth = i % 2 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(0, -165);
      ctx.lineTo(0, -205);
      ctx.stroke();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGarageWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Sleek glossy cyan-blue/white illuminated studio wall (Image 5)
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#104982');
    g.addColorStop(0.18, '#2382c9');
    g.addColorStop(0.45, '#6ec5f5');
    g.addColorStop(0.72, '#1d6eb5');
    g.addColorStop(1.0, '#0c2847');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    // Bright horizontal LED cove light bands
    const drawStrip = (y: number, h: number) => {
      const sg = ctx.createLinearGradient(0, y - h, 0, y + h * 2);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.4, 'rgba(235,250,255,0.95)');
      sg.addColorStop(0.6, 'rgba(255,255,255,1)');
      sg.addColorStop(1, 'rgba(180,235,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, y - h, 1024, h * 3);
    };
    drawStrip(68, 12);
    drawStrip(195, 10);
    drawStrip(418, 9);

    // Subtle vertical studio architectural ribs
    ctx.fillStyle = 'rgba(8,30,58,0.22)';
    for (let x = 0; x < 1024; x += 128) {
      ctx.fillRect(x, 0, 6, 512);
    }

    // Center original crest ("HIMACHAL GARAGE") positioned on back-wall band (UV center = +Z)
    const bx = 420;
    const by = 228;
    ctx.fillStyle = 'rgba(10,36,68,0.72)';
    ctx.fillRect(bx, by, 230, 88);
    ctx.strokeStyle = '#9be2ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 2, by + 2, 226, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIMACHAL', bx + 115, by + 40);
    ctx.fillStyle = '#ffd15c';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('GARAGE STUDIO', bx + 115, by + 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float sideFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float topFade = smoothstep(1.0, 0.88, vUv.y);
        float botFade = smoothstep(0.0, 0.14, vUv.y);
        float s1 = noise(vec2(vUv.x * 24.0, vUv.y * 4.5 + uTime * 1.5));
        float s2 = noise(vec2(vUv.x * 48.0 + 3.1, vUv.y * 8.5 + uTime * 2.6));
        float foam = smoothstep(0.30, 0.86, s1 * 0.62 + s2 * 0.38);
        float topFoam = smoothstep(0.80, 0.96, vUv.y) * 0.45;
        float bottomMist = smoothstep(0.26, 0.0, vUv.y) * 0.55;
        vec3 shadowWater = vec3(0.42, 0.48, 0.56);
        vec3 sunlitFoam = vec3(0.92, 0.84, 0.72);
        vec3 waterCol = mix(shadowWater, sunlitFoam, clamp(foam * 0.88 + topFoam + bottomMist, 0.0, 1.0));
        float alpha = sideFade * topFade * botFade * (0.62 + 0.34 * foam);
        gl_FragColor = vec4(waterCol, clamp(alpha, 0.0, 0.90));
      }
    `,
  });
}

function buildSpotLightTripod(): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.75, roughness: 0.35 });
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 14), darkMat);
  housing.rotation.x = Math.PI * 0.36;
  housing.position.y = 0.28;
  g.add(housing);

  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff4d6 }),
  );
  lens.position.set(0, 0.35, 0.16);
  lens.rotation.x = -Math.PI * 0.14;
  g.add(lens);

  // Subtle volumetric light cone pointing toward turntable center (+Z in local space)
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 2.8, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  cone.rotation.x = -Math.PI * 0.38;
  cone.position.set(0, 0.86, 1.42);
  g.add(cone);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.36, 6), darkMat);
    leg.position.set(Math.cos(a) * 0.14, 0.14, Math.sin(a) * 0.14);
    leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    g.add(leg);
  }
  return g;
}

function buildBronzeGuardianPlinth(kind: 'stag' | 'wolf'): THREE.Group {
  const g = new THREE.Group();
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3f2e1f,
    metalness: 0.78,
    roughness: 0.38,
    envMapIntensity: 0.65,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.12, 20), bronzeMat);
  base.position.y = 0.06;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.10, 18), bronzeMat);
  plinth.position.y = 0.16;
  g.add(base, plinth);

  // Curved carved scroll bust
  const dir = kind === 'stag' ? 1 : -1;
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-dir * 0.12, 0.18, 0),
    new THREE.Vector3(-dir * 0.04, 0.42, 0.02),
    new THREE.Vector3(dir * 0.08, 0.62, 0.06),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 10, 0.095, 8, false), bronzeMat));

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 7), bronzeMat);
  head.rotation.set(Math.PI * 0.44, 0, -dir * 0.28);
  head.position.set(dir * 0.14, 0.63, 0.13);
  g.add(head);

  if (kind === 'stag') {
    for (const s of [-1, 1]) {
      const antCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.07 + s * 0.04, 0.68, 0.06),
        new THREE.Vector3(0.05 + s * 0.14, 0.84, 0.04),
        new THREE.Vector3(0.04 + s * 0.19, 0.98, 0.02),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(antCurve, 8, 0.014, 5, false), bronzeMat));
      const tine = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.12, 5), bronzeMat);
      tine.position.set(0.06 + s * 0.12, 0.88, 0.09);
      tine.rotation.set(0.45, 0, -s * 0.35);
      g.add(tine);
    }
  } else {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 5), bronzeMat);
      ear.position.set(-0.08 + s * 0.065, 0.76, 0.05);
      ear.rotation.z = -s * 0.25;
      g.add(ear);
    }
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 6), bronzeMat);
    mane.position.set(-0.06, 0.48, -0.02);
    mane.rotation.x = -0.35;
    g.add(mane);
  }
  return g;
}

/**
 * Self-contained 3D cinematic lobby backdrop, studio garage bay, item hangar,
 * X-Suit forge shrine, and physically-balanced 3-point + rim lighting rig.
 * Positioned at `pedGroup` origin (0, 0, 0). Camera sits on -Z looking toward +Z (+X = screen LEFT).
 */
export function createLobbyEnvironment(isSoftwareGl = false): LobbyEnvironmentRig {
  const group = new THREE.Group();
  group.name = 'bgmi_lobby_environment';

  // --- Balanced 3-point + rim lighting rig (DirectionalLights avoid r155 distance-decay crushing!) ---
  const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.48);
  keyLight.position.set(3.4, 5.4, -4.6);
  const fillLight = new THREE.DirectionalLight(0xaad0f5, 0.56);
  fillLight.position.set(-4.2, 2.8, -3.4);
  const rimLight = new THREE.DirectionalLight(0xffbe66, 1.05);
  rimLight.position.set(-0.9, 3.8, 4.8);
  const bounceLight = new THREE.PointLight(0xffcf8f, 0.34, 18, 0);
  bounceLight.position.set(0.4, 0.9, -2.6);
  group.add(keyLight, fillLight, rimLight, bounceLight);

  // --- Photorealistic UE5-quality stage backdrop plates (bundled via Vite static ES imports) ---
  type PlateKey = 'golden_waterfall' | 'twilight_citadel' | 'verdant_shrine' | 'garage';
  const plateLoaded: Record<PlateKey, boolean> = {
    golden_waterfall: false,
    twilight_citadel: false,
    verdant_shrine: false,
    garage: false,
  };
  const texLoader = new THREE.TextureLoader();
  let syncPlateVis: (() => void) | null = null;
  const loadPlate = (key: PlateKey, url: string): THREE.Texture => {
    const tex = texLoader.load(
      url,
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.generateMipmaps = false;
        loaded.minFilter = THREE.LinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        loaded.needsUpdate = true;
        plateLoaded[key] = true;
        syncPlateVis?.();
      },
      undefined,
      () => {
        plateLoaded[key] = false;
      },
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.matrixAutoUpdate = true;
    return tex;
  };
  const plateTexMap: Record<PlateKey, THREE.Texture> = {
    golden_waterfall: loadPlate('golden_waterfall', stageGoldenUrl),
    twilight_citadel: loadPlate('twilight_citadel', stageTwilightUrl),
    verdant_shrine: loadPlate('verdant_shrine', stageVerdantUrl),
    garage: loadPlate('garage', stageGarageUrl),
  };

  // Transparent directional shadow-catcher floor + ambient soft ground contact halo over backdrop plates
  const plateOverlayGroup = new THREE.Group();
  const shadowCatcher = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.ShadowMaterial({ opacity: 0.44 }),
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = 0.004;
  shadowCatcher.receiveShadow = true;
  plateOverlayGroup.add(shadowCatcher);

  const softDotCanvas = document.createElement('canvas');
  softDotCanvas.width = 64;
  softDotCanvas.height = 64;
  const sdCtx = softDotCanvas.getContext('2d');
  if (sdCtx) {
    const g = sdCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sdCtx.fillStyle = g;
    sdCtx.fillRect(0, 0, 64, 64);
  }
  const softMoteTex = new THREE.CanvasTexture(softDotCanvas);
  softMoteTex.colorSpace = THREE.SRGBColorSpace;

  const moteCount = isSoftwareGl ? 22 : 48;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (((i * 53) % 100) / 100) * 8.4 - 4.2;
    motePos[i * 3 + 1] = (((i * 37) % 100) / 100) * 3.4 + 0.15;
    motePos[i * 3 + 2] = (((i * 71) % 100) / 100) * 5.2 - 1.2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffc6d6,
    map: softMoteTex,
    size: 0.11,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const plateMotes = new THREE.Points(moteGeo, moteMat);
  plateOverlayGroup.add(plateMotes);
  plateOverlayGroup.visible = false;
  group.add(plateOverlayGroup);

  // --- Shared opaque sky dome (swapped textures per theme) ---
  const skyTexMap: Record<Exclude<LobbyStageThemeId, 'himachal_ridge'>, THREE.CanvasTexture> = {
    golden_waterfall: createSkyPanoramaTexture('golden_waterfall'),
    twilight_citadel: createSkyPanoramaTexture('twilight_citadel'),
    verdant_shrine: createSkyPanoramaTexture('verdant_shrine'),
    alpine_station: createSkyPanoramaTexture('alpine_station'),
  };
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTexMap.golden_waterfall,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(46, 28, 18), skyMat);
  skyDome.rotation.y = Math.PI * 0.5;
  group.add(skyDome);

  // --- THEME 1: Golden Waterfall Temple (Image 2 default) ---
  const waterfallGroup = new THREE.Group();
  group.add(waterfallGroup);

  const warmStoneTex = createFlagstoneFloorTexture('#844f2b', '#3a1f0e', '#9c6238', true);
  const warmFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 12.6, 0.24, 40),
    new THREE.MeshStandardMaterial({ map: warmStoneTex, roughness: 0.86, metalness: 0.04 }),
  );
  warmFloor.position.y = -0.11;
  warmFloor.receiveShadow = true;
  waterfallGroup.add(warmFloor);

  // Carved sandstone curb ring around temple terrace edge
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x6e3f1f, roughness: 0.88, metalness: 0.05 });
  const terraceCurb = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.16, 6, 48), curbMat);
  terraceCurb.rotation.x = Math.PI / 2;
  terraceCurb.position.y = 0.02;
  waterfallGroup.add(terraceCurb);

  // Distant valley lagoon basin beneath waterfall
  const lagoon = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 22),
    new THREE.MeshStandardMaterial({ color: 0x2e423e, roughness: 0.22, metalness: 0.62, fog: false }),
  );
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.set(0, -0.35, 19.5);
  waterfallGroup.add(lagoon);

  // Low golden-moss valley riverbank mounds
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x70562e, roughness: 0.92, fog: false });
  const bankSpecs: Array<[number, number, number, number, number]> = [
    [13.5, 0.4, 15.5, 9.5, 1.8],
    [-12.5, 0.3, 15.0, 10.5, 1.5],
    [4.5, 0.2, 20.5, 5.2, 1.1],
    [-6.2, 0.3, 19.8, 6.4, 1.3],
  ];
  for (const [bx, by, bz, br, bh] of bankSpecs) {
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(br * 0.65, br, bh, 12), bankMat);
    mound.position.set(bx, by, bz);
    waterfallGroup.add(mound);
  }

  // Striated sandstone cliff walls & monumental hooded ancient guardian statues
  const cliffTex = createCliffRockTexture();
  const cliffMat = new THREE.MeshStandardMaterial({
    map: cliffTex,
    roughness: 0.90,
    metalness: 0.03,
    fog: false,
  });
  const cliffDarkMat = new THREE.MeshStandardMaterial({
    map: cliffTex,
    color: 0xb89678,
    roughness: 0.92,
    metalness: 0.02,
    fog: false,
  });

  // Back canyon lip behind waterfall top (framed so golden sky shines above!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 3.5), cliffDarkMat);
  backWall.position.set(-0.6, 2.8, 26.2);
  waterfallGroup.add(backWall);

  // Sculpted hooded flanking guardian statues (framed cleanly inside viewport!)
  for (const s of [-1, 1]) {
    const sx = s === 1 ? 6.2 : -7.4;
    const sz = 23.4;
    // Stepped outer cliff spire
    const outerSpire = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 6.2, 9.2, 7), cliffDarkMat);
    outerSpire.position.set(s * 14.2, 4.0, 25.5);
    outerSpire.rotation.y = s * 0.4;
    waterfallGroup.add(outerSpire);

    const farSpire = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 8.8, 7.2, 7), cliffDarkMat);
    farSpire.position.set(s * 22.8, 3.0, 24.0);
    farSpire.rotation.y = -s * 0.3;
    waterfallGroup.add(farSpire);

    // Lower terraced rock pedestal
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 4.8, 3.2, 8), cliffMat);
    tier1.position.set(sx, 1.3, sz);
    tier1.rotation.y = s * 0.25;
    waterfallGroup.add(tier1);

    // Draped statue torso & broad carved shoulders
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.9, 3.8, 8), cliffMat);
    torso.scale.set(1.15, 1, 0.78);
    torso.position.set(sx, 4.4, sz);
    torso.rotation.y = -s * 0.22;
    waterfallGroup.add(torso);

    // Carved hooded cowl & shadowed recessed visage
    const hood = new THREE.Mesh(new THREE.ConeGeometry(1.85, 3.0, 7), cliffMat);
    hood.scale.set(1.0, 1, 0.85);
    hood.position.set(sx - s * 0.15, 7.4, sz - 0.1);
    waterfallGroup.add(hood);

    const faceShadow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.55, 1.35, 8),
      new THREE.MeshBasicMaterial({ color: 0x3b2110, fog: false }),
    );
    faceShadow.position.set(sx - s * 0.18, 6.9, sz - 0.98);
    waterfallGroup.add(faceShadow);
  }

  // Central mossy rock outcrop splitting waterfall into dramatic forked streams
  const splitRock = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.9, 2.6, 7), cliffDarkMat);
  splitRock.position.set(-0.2, 1.0, 22.8);
  waterfallGroup.add(splitRock);

  // Animated GLSL cascading waterfall sheet between statues
  const waterfallMat = createWaterfallShader();
  const waterfallMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 7.2), waterfallMat);
  waterfallMesh.position.set(-0.8, 3.1, 23.8);
  waterfallMesh.rotation.y = Math.PI; // faces -Z toward camera
  waterfallGroup.add(waterfallMesh);

  // Soft radial-gradient rising golden mist billboard at waterfall base
  const mistTex = createSoftMistTexture();
  const mistMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 5.4),
    new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  mistMesh.position.set(-0.7, 1.2, 20.6);
  waterfallGroup.add(mistMesh);

  // Overhanging gnarled cherry-blossom branch top-left (+X is screen left!)
  const branchMat = new THREE.MeshStandardMaterial({ color: 0x3f2012, roughness: 0.88 });
  const branchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(6.2, 3.45, 2.0),
    new THREE.Vector3(4.1, 2.95, 1.55),
    new THREE.Vector3(2.45, 2.62, 1.45),
    new THREE.Vector3(1.05, 2.48, 1.85),
  ]);
  waterfallGroup.add(new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 14, 0.095, 7, false), branchMat));

  const subBranches: THREE.Vector3[][] = [
    [new THREE.Vector3(4.2, 2.98, 1.55), new THREE.Vector3(3.3, 3.38, 1.3), new THREE.Vector3(2.2, 3.48, 1.5)],
    [new THREE.Vector3(3.2, 2.75, 1.48), new THREE.Vector3(3.7, 2.38, 1.9), new THREE.Vector3(4.5, 2.22, 2.1)],
    [new THREE.Vector3(2.2, 2.58, 1.5), new THREE.Vector3(1.45, 2.84, 1.4), new THREE.Vector3(0.65, 2.92, 1.65)],
  ];
  for (const pts of subBranches) {
    waterfallGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.04, 5, false), branchMat),
    );
  }

  // Layered crisp 5-petal sakura blossom cluster sprays framed in top-left canopy
  const sakuraTex = createSakuraClusterTexture();
  const sakuraTints = [0xffc4d6, 0xff9eba, 0xffd9e5, 0xf786a8];
  const sakuraMats = sakuraTints.map(
    (col) =>
      new THREE.MeshBasicMaterial({
        map: sakuraTex,
        color: col,
        transparent: true,
        alphaTest: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
  );
  const sprayCoords: Array<[number, number, number, number, number, number]> = [
    [4.6, 3.15, 1.35, 2.0, 1.25, 0.25],
    [3.55, 2.96, 1.22, 1.85, 1.15, -0.35],
    [2.65, 2.72, 1.18, 1.65, 1.05, 0.42],
    [1.85, 2.56, 1.35, 1.45, 0.95, -0.18],
    [1.12, 2.50, 1.62, 1.2, 0.82, 0.55],
    [0.72, 2.82, 1.55, 1.08, 0.74, -0.45],
    [2.95, 3.34, 1.15, 1.75, 1.05, 0.15],
    [2.05, 3.38, 1.35, 1.45, 0.92, -0.52],
    [4.15, 2.48, 1.82, 1.55, 0.98, 0.3],
    [3.45, 2.34, 1.75, 1.35, 0.86, -0.25],
    [4.95, 2.72, 1.65, 1.75, 1.08, 0.48],
    [2.45, 3.04, 1.28, 1.55, 0.98, 0.12],
    [3.85, 3.38, 1.4, 1.85, 1.08, -0.14],
    [1.48, 2.92, 1.42, 1.25, 0.84, 0.36],
  ];
  sprayCoords.forEach(([bx, by, bz, bw, bh, rz], idx) => {
    const spray = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), sakuraMats[idx % sakuraMats.length]);
    spray.position.set(bx, by, bz);
    spray.rotation.set(0.18, Math.PI, rz);
    waterfallGroup.add(spray);
  });

  // Drifting cherry-blossom petals
  const petalCount = isSoftwareGl ? 24 : 50;
  const petalPos = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = ((i * 47) % 100) / 100 * 10 - 3.5;
    petalPos[i * 3 + 1] = ((i * 31) % 100) / 100 * 4.2 + 0.2;
    petalPos[i * 3 + 2] = ((i * 61) % 100) / 100 * 6 - 1.5;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petals = new THREE.Points(
    petalGeo,
    new THREE.PointsMaterial({ color: 0xffb3c8, size: 0.09, transparent: true, opacity: 0.88, depthWrite: false }),
  );
  waterfallGroup.add(petals);

  // --- THEME 2: Twilight Citadel (Image 1) ---
  const citadelGroup = new THREE.Group();
  group.add(citadelGroup);

  const slateTex = createFlagstoneFloorTexture('#323a4a', '#1b202b', '#3f495c');
  const slateFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 17, 0.14, 36),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.62, metalness: 0.2 }),
  );
  slateFloor.position.y = -0.06;
  slateFloor.receiveShadow = true;
  citadelGroup.add(slateFloor);

  const gothicMat = new THREE.MeshStandardMaterial({ color: 0x202a40, roughness: 0.72, metalness: 0.25, fog: false });
  const gothicTrimMat = new THREE.MeshStandardMaterial({ color: 0x344363, roughness: 0.62, metalness: 0.32, fog: false });
  // Low crenellated gothic courtyard parapet & battlements
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(36, 0.9, 0.6), gothicMat);
  parapet.position.set(0, 0.42, 15.8);
  citadelGroup.add(parapet);
  for (let mx = -14; mx <= 14; mx += 2.8) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.7), gothicTrimMat);
    merlon.position.set(mx, 1.12, 15.8);
    citadelGroup.add(merlon);
  }
  // Framed gothic cathedral spires (pointed roofs + blazing crimson rose-orb inside viewport!)
  const spireSpecs: Array<[number, number, number, number, boolean]> = [
    [-2.4, 22, 1.85, 6.2, true],
    [-8.2, 23.5, 1.45, 5.4, false],
    [-12.8, 25, 1.55, 5.0, false],
    [6.4, 24, 1.5, 5.6, false],
    [11.4, 25.5, 1.35, 4.6, false],
  ];
  for (const [sx, sz, sr, sh, blazing] of spireSpecs) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(sr * 1.65, sh, sr * 1.65), gothicMat);
    tower.position.set(sx, sh * 0.5, sz);
    citadelGroup.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(sr * 1.35, sh * 0.68, 4), gothicTrimMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(sx, sh + sh * 0.34, sz);
    citadelGroup.add(roof);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.2, 5), gothicTrimMat);
    finial.position.set(sx, sh + sh * 0.68 + 0.55, sz);
    citadelGroup.add(finial);
    if (blazing) {
      const orbHalo = new THREE.Mesh(
        new THREE.CircleGeometry(2.65, 24),
        new THREE.MeshBasicMaterial({
          color: 0xff2a48,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          side: THREE.DoubleSide,
        }),
      );
      orbHalo.position.set(sx, sh * 0.88, sz - sr * 0.92);
      citadelGroup.add(orbHalo);
      const orb = new THREE.Mesh(
        new THREE.CircleGeometry(1.18, 20),
        new THREE.MeshBasicMaterial({ color: 0xff5a6e, fog: false, side: THREE.DoubleSide }),
      );
      orb.position.set(sx, sh * 0.88, sz - sr * 0.95);
      citadelGroup.add(orb);
    }
  }
  // Crimson rune glow streak across floor
  const crimsonRing = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.55, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff2e4c,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  crimsonRing.rotation.x = -Math.PI / 2;
  crimsonRing.position.y = 0.02;
  citadelGroup.add(crimsonRing);

  // --- THEME 3: Verdant Shrine / X-Suit Forge (Image 3) ---
  const shrineGroup = new THREE.Group();
  group.add(shrineGroup);

  const shrineFloorTex = createRunicPedestalTexture();
  const shrineFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(14, 15, 0.14, 36),
    new THREE.MeshStandardMaterial({ color: 0x3b473a, roughness: 0.84, metalness: 0.08 }),
  );
  shrineFloor.position.y = -0.06;
  shrineFloor.receiveShadow = true;
  shrineGroup.add(shrineFloor);

  const runicDais = new THREE.Mesh(
    new THREE.CylinderGeometry(1.95, 2.18, 0.09, 36),
    new THREE.MeshStandardMaterial({ map: shrineFloorTex, roughness: 0.46, metalness: 0.48 }),
  );
  runicDais.position.y = -0.025;
  runicDais.receiveShadow = true;
  shrineGroup.add(runicDais);

  // Sculpted bronze Stag (screen left +X) and Wolf (screen right -X) guardian plinths flanking dais
  const stagPlinth = buildBronzeGuardianPlinth('stag');
  stagPlinth.position.set(0.84, 0.01, 0.08);
  stagPlinth.rotation.y = Math.PI * 0.78;
  stagPlinth.scale.setScalar(0.82);
  shrineGroup.add(stagPlinth);

  const wolfPlinth = buildBronzeGuardianPlinth('wolf');
  wolfPlinth.position.set(-0.84, 0.01, 0.08);
  wolfPlinth.rotation.y = -Math.PI * 0.78;
  wolfPlinth.scale.setScalar(0.82);
  shrineGroup.add(wolfPlinth);

  // Flanking tiered bronze braziers with soft layered emerald-gold flame
  const brazierMat = new THREE.MeshStandardMaterial({ color: 0x52422f, metalness: 0.76, roughness: 0.34 });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x8eff4d,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xeaffb8 });
  for (const s of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.22, 10), brazierMat);
    foot.position.set(s * 2.45, 0.11, 1.85);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.20, 0.24, 12), brazierMat);
    bowl.position.set(s * 2.45, 0.32, 1.85);
    shrineGroup.add(foot, bowl);
    const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 10), flameOuterMat);
    flameOuter.position.set(s * 2.45, 0.56, 1.85);
    const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), flameCoreMat);
    flameCore.position.set(s * 2.45, 0.50, 1.85);
    shrineGroup.add(flameOuter, flameCore);
  }

  // Distant moody atmospheric moon behind mist (subtle, never cartoonish bright cyan ring!)
  const planetGroup = new THREE.Group();
  planetGroup.position.set(7.2, 6.2, 28);
  planetGroup.rotation.set(0.38, -0.25, -0.42);
  shrineGroup.add(planetGroup);

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 28, 22),
    new THREE.MeshBasicMaterial({ color: 0x3b5f6e, transparent: true, opacity: 0.55, fog: false }),
  );
  planetGroup.add(planet);

  const planetRing = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 5.8, 48),
    new THREE.MeshBasicMaterial({
      color: 0x7aa6b5,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  planetRing.rotation.x = Math.PI * 0.48;
  planetGroup.add(planetRing);

  // Layered misty dark slate mountain silhouettes flanking horizon
  const jadeMat = new THREE.MeshStandardMaterial({
    map: cliffTex,
    color: 0x2c3e40,
    roughness: 0.94,
    metalness: 0.04,
    fog: false,
  });
  const jadeSpecs: Array<[number, number, number, number]> = [
    [-9.2, 26.5, 5.6, 7.6],
    [-14.5, 25.0, 6.8, 6.2],
    [-4.8, 28.0, 4.8, 5.2],
    [13.5, 27.5, 6.4, 6.8],
  ];
  for (const [jx, jz, jr, jh] of jadeSpecs) {
    const crag = new THREE.Mesh(new THREE.CylinderGeometry(jr * 0.34, jr, jh, 9), jadeMat);
    crag.position.set(jx, jh * 0.38, jz);
    crag.rotation.y = jx * 0.3;
    shrineGroup.add(crag);
  }
  const shrineMist = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 6.2),
    new THREE.MeshBasicMaterial({
      map: mistTex,
      color: 0x9cd6d0,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  shrineMist.position.set(0, 1.4, 21.5);
  shrineGroup.add(shrineMist);

  // --- THEME 4: Alpine Grand Station ---
  const stationGroup = new THREE.Group();
  group.add(stationGroup);

  const stationTex = createFlagstoneFloorTexture('#8e8579', '#4c453c', '#a89d8e');
  stationTex.repeat.set(9, 9);
  const stationFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 27, 0.14, 48),
    new THREE.MeshStandardMaterial({ map: stationTex, roughness: 0.76, metalness: 0.10 }),
  );
  stationFloor.position.y = -0.06;
  stationFloor.receiveShadow = true;
  stationGroup.add(stationFloor);

  // Subtle brass platform guide line across floor
  const platformTrimMat = new THREE.MeshStandardMaterial({ color: 0xb8964e, metalness: 0.62, roughness: 0.36 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3a47, metalness: 0.72, roughness: 0.38 });
  const pierStoneMat = new THREE.MeshStandardMaterial({ color: 0x5c5b59, roughness: 0.85, metalness: 0.08 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffdfa0 });
  const platformRing = new THREE.Mesh(new THREE.RingGeometry(4.15, 4.28, 48), platformTrimMat);
  platformRing.rotation.x = -Math.PI / 2;
  platformRing.position.y = 0.012;
  stationGroup.add(platformRing);

  // Grounded Victorian steel-and-stone station arches resting solidly on piers
  const archSpan = 9.0;
  const pierTopY = 2.0;
  const archZs = [5.2, 10.4, 15.6, 20.8];
  for (let i = 0; i < archZs.length; i++) {
    const az = archZs[i];
    // Twin stone pedestals + iron columns grounding each arch firmly to the floor
    for (const sx of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 1.05), pierStoneMat);
      base.position.set(sx * archSpan, 0.30, az);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, pierTopY, 12), ironMat);
      col.position.set(sx * archSpan, pierTopY * 0.5, az);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.92), platformTrimMat);
      cap.position.set(sx * archSpan, pierTopY + 0.06, az);
      // Warm globe station lantern mounted on inner side of each pier
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), ironMat);
      arm.position.set(sx * (archSpan - 0.52), 2.38, az);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), lampGlowMat);
      globe.position.set(sx * (archSpan - 0.80), 2.18, az);
      stationGroup.add(base, col, cap, arm, globe);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(archSpan, 0.24, 10, 40, Math.PI), ironMat);
    arch.position.set(0, pierTopY, az);
    stationGroup.add(arch);
    // Secondary decorative inner flange arch
    const innerArch = new THREE.Mesh(new THREE.TorusGeometry(archSpan - 0.48, 0.08, 8, 40, Math.PI), platformTrimMat);
    innerArch.position.set(0, pierTopY, az);
    stationGroup.add(innerArch);
  }
  // Longitudinal steel purlin beams connecting arches overhead
  for (const ang of [Math.PI * 0.2, Math.PI * 0.35, Math.PI * 0.5, Math.PI * 0.65, Math.PI * 0.8]) {
    const px = Math.cos(ang) * archSpan;
    const py = pierTopY + Math.sin(ang) * archSpan;
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, archZs[archZs.length - 1] - archZs[0] + 0.4), ironMat);
    purlin.position.set(px, py, (archZs[0] + archZs[archZs.length - 1]) * 0.5);
    stationGroup.add(purlin);
  }

  // Painted Roman-numeral brass station clock suspended from rear steel cross-truss
  const clockBeam = new THREE.Mesh(new THREE.BoxGeometry(archSpan * 1.9, 0.26, 0.26), ironMat);
  clockBeam.position.set(0, 6.2, archZs[2]);
  stationGroup.add(clockBeam);
  const clockHanger = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 10), ironMat);
  clockHanger.position.set(0, 5.7, archZs[2]);
  stationGroup.add(clockHanger);

  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256;
  clockCanvas.height = 256;
  const cctx = clockCanvas.getContext('2d');
  if (cctx) {
    const grad = cctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    grad.addColorStop(0, '#f4ebd4');
    grad.addColorStop(0.82, '#e2d3b1');
    grad.addColorStop(1, '#b8a27a');
    cctx.fillStyle = grad;
    cctx.beginPath();
    cctx.arc(128, 128, 126, 0, Math.PI * 2);
    cctx.fill();
    cctx.strokeStyle = '#3b2f1e';
    cctx.lineWidth = 4;
    cctx.beginPath();
    cctx.arc(128, 128, 112, 0, Math.PI * 2);
    cctx.stroke();
    cctx.beginPath();
    cctx.arc(128, 128, 86, 0, Math.PI * 2);
    cctx.lineWidth = 2;
    cctx.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const isHour = i % 5 === 0;
      const r0 = isHour ? 92 : 103;
      cctx.strokeStyle = '#241c12';
      cctx.lineWidth = isHour ? 3.5 : 1.5;
      cctx.beginPath();
      cctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      cctx.lineTo(128 + Math.cos(a) * 111, 128 + Math.sin(a) * 111);
      cctx.stroke();
    }
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    cctx.fillStyle = '#1f1810';
    cctx.font = 'bold 20px Georgia, serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      cctx.fillText(numerals[i], 128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72);
    }
    // Hour & minute hands (10:10 iconic watchmaker pose)
    cctx.strokeStyle = '#1c1917';
    cctx.lineCap = 'round';
    cctx.lineWidth = 7;
    cctx.beginPath();
    cctx.moveTo(128, 128);
    cctx.lineTo(128 - 44, 128 - 28);
    cctx.stroke();
    cctx.lineWidth = 5;
    cctx.beginPath();
    cctx.moveTo(128, 128);
    cctx.lineTo(128 + 64, 128 - 38);
    cctx.stroke();
    cctx.fillStyle = '#a0792b';
    cctx.beginPath();
    cctx.arc(128, 128, 9, 0, Math.PI * 2);
    cctx.fill();
  }
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.14, 12, 36), platformTrimMat);
  clockRim.position.set(0, 6.2, archZs[2] - 0.14);
  const clockBacking = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.24, 32), ironMat);
  clockBacking.rotation.x = Math.PI / 2;
  clockBacking.position.set(0, 6.2, archZs[2] + 0.02);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.36, 32),
    new THREE.MeshBasicMaterial({ map: clockTex, side: THREE.DoubleSide }),
  );
  clockFace.position.set(0, 6.2, archZs[2] - 0.12);
  clockFace.rotation.y = Math.PI;
  stationGroup.add(clockRim, clockBacking, clockFace);

  // Soft distant alpine ridge silhouette ring so horizon looks atmospheric
  const alpineCanvas = document.createElement('canvas');
  alpineCanvas.width = 512;
  alpineCanvas.height = 160;
  const actx = alpineCanvas.getContext('2d');
  if (actx) {
    actx.clearRect(0, 0, 512, 160);
    actx.fillStyle = '#6f859c';
    actx.beginPath();
    actx.moveTo(0, 160);
    for (let x = 0; x <= 512; x += 16) {
      const h = 48 + Math.abs(Math.sin(x * 0.018)) * 52 + Math.sin(x * 0.055) * 18;
      actx.lineTo(x, 160 - h);
    }
    actx.lineTo(512, 160);
    actx.closePath();
    actx.fill();
    actx.fillStyle = '#cbd9e8';
    actx.beginPath();
    actx.moveTo(0, 160);
    for (let x = 0; x <= 512; x += 16) {
      const h = 36 + Math.abs(Math.sin(x * 0.018 + 0.4)) * 34 + Math.cos(x * 0.04) * 12;
      actx.lineTo(x, 160 - h);
    }
    actx.lineTo(512, 160);
    actx.closePath();
    actx.fill();
  }
  const alpineTex = new THREE.CanvasTexture(alpineCanvas);
  alpineTex.wrapS = THREE.RepeatWrapping;
  alpineTex.repeat.set(3, 1);
  alpineTex.colorSpace = THREE.SRGBColorSpace;
  const alpineRing = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 9.5, 40, 1, true),
    new THREE.MeshBasicMaterial({ map: alpineTex, transparent: true, opacity: 0.72, side: THREE.BackSide, fog: true }),
  );
  alpineRing.position.y = 3.2;
  stationGroup.add(alpineRing);

  // --- MODE: Vehicle Studio Garage Bay (Image 5) ---
  const garageGroup = new THREE.Group();
  group.add(garageGroup);

  const garageWallTex = createGarageWallTexture();
  const garageWall = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 10.5, 6.4, 40, 1, true),
    new THREE.MeshBasicMaterial({ map: garageWallTex, side: THREE.BackSide, fog: false }),
  );
  garageWall.position.y = 3.0;
  garageWall.rotation.y = Math.PI * 0.94;
  garageGroup.add(garageWall);

  const garageFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(10.6, 10.6, 0.12, 40),
    new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.36, metalness: 0.58 }),
  );
  garageFloor.position.y = -0.06;
  garageFloor.receiveShadow = true;
  garageGroup.add(garageFloor);

  // Rotating dark metallic turntable with glowing amber-gold LED ring (Image 5!)
  const turntable = new THREE.Group();
  garageGroup.add(turntable);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 3.55, 0.10, 48),
    new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.26, metalness: 0.78 }),
  );
  deck.position.y = 0.01;
  deck.receiveShadow = true;
  turntable.add(deck);

  const amberRing = new THREE.Mesh(
    new THREE.RingGeometry(3.02, 3.24, 48),
    new THREE.MeshBasicMaterial({ color: 0xffb732, side: THREE.DoubleSide }),
  );
  amberRing.rotation.x = -Math.PI / 2;
  amberRing.position.y = 0.068;
  turntable.add(amberRing);

  const innerCyanRing = new THREE.Mesh(
    new THREE.RingGeometry(2.25, 2.34, 48),
    new THREE.MeshBasicMaterial({ color: 0x62d0ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  innerCyanRing.rotation.x = -Math.PI / 2;
  innerCyanRing.position.y = 0.068;
  turntable.add(innerCyanRing);

  // 3 concentric overhead circular white LED light rings
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const r of [1.85, 3.15, 4.55]) {
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 8, 44), ledMat);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = 4.65;
    garageGroup.add(ledRing);
  }
  const garageCeiling = new THREE.Mesh(
    new THREE.CircleGeometry(10.6, 36),
    new THREE.MeshBasicMaterial({ color: 0x112b4a, side: THREE.BackSide }),
  );
  garageCeiling.rotation.x = -Math.PI / 2;
  garageCeiling.position.y = 5.2;
  garageGroup.add(garageCeiling);

  // 4 angled black floor stage spotlights with light cones
  const spotAngles = [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.28, -Math.PI * 0.74];
  for (const a of spotAngles) {
    const spot = buildSpotLightTripod();
    spot.position.set(Math.sin(a) * 4.75, 0, Math.cos(a) * 4.75);
    spot.lookAt(0, 0.5, 0);
    garageGroup.add(spot);
  }

  // --- MODE: Floating 3D Tactical Item Hangar (BGMI sleek gun-lab stage) ---
  const hangarGroup = new THREE.Group();
  group.add(hangarGroup);

  const domeCanvas = document.createElement('canvas');
  domeCanvas.width = 64;
  domeCanvas.height = 256;
  const dctx = domeCanvas.getContext('2d');
  if (dctx) {
    const dg = dctx.createLinearGradient(0, 0, 0, 256);
    dg.addColorStop(0.0, '#070b14');
    dg.addColorStop(0.38, '#0f1829');
    dg.addColorStop(0.55, '#19263c');
    dg.addColorStop(0.75, '#0d1522');
    dg.addColorStop(1.0, '#070b12');
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 64, 256);
  }
  const hangarDomeTex = new THREE.CanvasTexture(domeCanvas);
  hangarDomeTex.colorSpace = THREE.SRGBColorSpace;
  const hangarDome = new THREE.Mesh(
    new THREE.SphereGeometry(22, 24, 16),
    new THREE.MeshBasicMaterial({ map: hangarDomeTex, side: THREE.BackSide, fog: false }),
  );
  hangarGroup.add(hangarDome);

  const hangarFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 12, 0.1, 48),
    new THREE.MeshStandardMaterial({ color: 0x151e2b, roughness: 0.36, metalness: 0.62 }),
  );
  hangarFloor.position.y = -0.05;
  hangarFloor.receiveShadow = true;
  hangarGroup.add(hangarFloor);

  // Sleek dark metallic pedestal turntable beneath weapon/item
  const hangarDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.56, 0.06, 48),
    new THREE.MeshStandardMaterial({ color: 0x1d2633, roughness: 0.28, metalness: 0.80 }),
  );
  hangarDeck.position.y = 0.015;
  hangarGroup.add(hangarDeck);

  const hangarAccentMat = new THREE.MeshBasicMaterial({
    color: 0xf5c542,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const hangarHalo = new THREE.Mesh(new THREE.RingGeometry(1.36, 1.41, 56), hangarAccentMat);
  hangarHalo.rotation.x = -Math.PI / 2;
  hangarHalo.position.y = 0.048;
  hangarGroup.add(hangarHalo);

  const hangarInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 0.94, 56),
    new THREE.MeshBasicMaterial({
      color: 0x6ba7e8,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  hangarInnerRing.rotation.x = -Math.PI / 2;
  hangarInnerRing.position.y = 0.048;
  hangarGroup.add(hangarInnerRing);

  // Soft vertical-and-edge fading volumetric light cone (no harsh flat triangle!)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 64;
  beamCanvas.height = 128;
  const bctx = beamCanvas.getContext('2d');
  if (bctx) {
    const bg = bctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0.0, 'rgba(200, 224, 255, 0.24)');
    bg.addColorStop(0.32, 'rgba(170, 206, 255, 0.14)');
    bg.addColorStop(0.75, 'rgba(140, 186, 255, 0.04)');
    bg.addColorStop(1.0, 'rgba(120, 170, 255, 0.0)');
    bctx.fillStyle = bg;
    bctx.fillRect(0, 0, 64, 128);
  }
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;
  const hangarBeam = new THREE.Mesh(
    new THREE.ConeGeometry(2.3, 5.2, 32, 1, true),
    new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  hangarBeam.position.y = 2.6;
  hangarGroup.add(hangarBeam);

  // Subtle ambient rim highlight pad for open `himachal_ridge`
  const ridgePad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.85, 2.05, 0.08, 32),
    new THREE.MeshStandardMaterial({ map: shrineFloorTex, roughness: 0.55, metalness: 0.32 }),
  );
  ridgePad.position.y = -0.02;
  group.add(ridgePad);

  let currentTheme: LobbyStageThemeId = 'golden_waterfall';
  let currentMode: LobbyStageMode = 'lobby';

  const getActivePlateKey = (): PlateKey | null => {
    if (currentMode === 'garage') return 'garage';
    if (currentMode === 'hangar') return null;
    const effectiveTheme: LobbyStageThemeId = currentMode === 'xsuit_forge' ? 'verdant_shrine' : currentTheme;
    if (
      effectiveTheme === 'golden_waterfall' ||
      effectiveTheme === 'twilight_citadel' ||
      effectiveTheme === 'verdant_shrine'
    ) {
      return effectiveTheme;
    }
    return null;
  };

  const applyVisibilityAndLighting = () => {
    const isGarage = currentMode === 'garage';
    const isHangar = currentMode === 'hangar';
    const isForge = currentMode === 'xsuit_forge';
    const effectiveTheme: LobbyStageThemeId = isForge ? 'verdant_shrine' : currentTheme;
    const activePlateKey = getActivePlateKey();
    const usePlate = Boolean(activePlateKey && plateLoaded[activePlateKey]);

    // When the high-res UE5 backdrop plate is loaded, hide primitive placeholder 3D stage meshes
    // and show only the shadow-catcher ground plane + live drifting 3D atmospheric motes.
    garageGroup.visible = isGarage && !usePlate;
    hangarGroup.visible = isHangar;

    const showTheme = !isGarage && !isHangar;
    waterfallGroup.visible = showTheme && effectiveTheme === 'golden_waterfall' && !usePlate;
    citadelGroup.visible = showTheme && effectiveTheme === 'twilight_citadel' && !usePlate;
    shrineGroup.visible = showTheme && effectiveTheme === 'verdant_shrine' && !usePlate;
    stationGroup.visible = showTheme && effectiveTheme === 'alpine_station';
    ridgePad.visible = showTheme && effectiveTheme === 'himachal_ridge';
    plateOverlayGroup.visible = usePlate;

    if (usePlate && activePlateKey) {
      if (activePlateKey === 'golden_waterfall') {
        moteMat.color.setHex(0xffb8cc);
        moteMat.size = 0.095;
        moteMat.opacity = 0.86;
        plateMotes.visible = true;
      } else if (activePlateKey === 'verdant_shrine') {
        moteMat.color.setHex(0xa3ff66);
        moteMat.size = 0.115;
        moteMat.opacity = 0.84;
        plateMotes.visible = true;
      } else if (activePlateKey === 'twilight_citadel') {
        moteMat.color.setHex(0xff526b);
        moteMat.size = 0.105;
        moteMat.opacity = 0.78;
        plateMotes.visible = true;
      } else {
        plateMotes.visible = false;
      }
    }

    if (showTheme && effectiveTheme !== 'himachal_ridge' && !usePlate) {
      skyDome.visible = true;
      skyMat.map = skyTexMap[effectiveTheme];
      skyMat.needsUpdate = true;
    } else {
      skyDome.visible = false;
    }

    if (isGarage) {
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 1.05;
      fillLight.color.setHex(0x9ed8ff);
      fillLight.intensity = 0.54;
      rimLight.color.setHex(0xffe0a3);
      rimLight.intensity = 0.82;
      bounceLight.color.setHex(0xd6f0ff);
      bounceLight.intensity = 0.20;
    } else if (isHangar) {
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 1.18;
      fillLight.color.setHex(0x90b8e8);
      fillLight.intensity = 0.48;
      rimLight.color.setHex(0xffe49e);
      rimLight.intensity = 0.92;
      bounceLight.intensity = 0.24;
    } else if (effectiveTheme === 'golden_waterfall') {
      keyLight.color.setHex(0xffe4b5);
      keyLight.intensity = 1.24;
      fillLight.color.setHex(0x93bce8);
      fillLight.intensity = 0.44;
      rimLight.color.setHex(0xffb454);
      rimLight.intensity = 0.88;
      bounceLight.color.setHex(0xffc982);
      bounceLight.intensity = 0.22;
    } else if (effectiveTheme === 'twilight_citadel') {
      keyLight.color.setHex(0xd8e4ff);
      keyLight.intensity = 1.16;
      fillLight.color.setHex(0x6f99e0);
      fillLight.intensity = 0.48;
      rimLight.color.setHex(0xff5270);
      rimLight.intensity = 1.02;
      bounceLight.color.setHex(0xff9e8f);
      bounceLight.intensity = 0.24;
    } else if (effectiveTheme === 'verdant_shrine') {
      keyLight.color.setHex(0xe8f5ee);
      keyLight.intensity = 1.18;
      fillLight.color.setHex(0x8bc4db);
      fillLight.intensity = 0.48;
      rimLight.color.setHex(0x90e864);
      rimLight.intensity = 0.86;
      bounceLight.color.setHex(0x9ee088);
      bounceLight.intensity = 0.22;
    } else {
      keyLight.color.setHex(0xfff0d6);
      keyLight.intensity = 1.18;
      fillLight.color.setHex(0xa8c8eb);
      fillLight.intensity = 0.48;
      rimLight.color.setHex(0xffd896);
      rimLight.intensity = 0.72;
      bounceLight.color.setHex(0xffe4b8);
      bounceLight.intensity = 0.22;
    }
  };

  syncPlateVis = applyVisibilityAndLighting;
  applyVisibilityAndLighting();

  return {
    group,
    setTheme(theme) {
      currentTheme = theme;
      applyVisibilityAndLighting();
    },
    setStageMode(mode) {
      currentMode = mode;
      applyVisibilityAndLighting();
    },
    setAccentColor(hex) {
      hangarAccentMat.color.set(hex);
      amberRing.material.color.setHex(0xffb732);
    },
    usesOpaqueBackdrop() {
      if (currentMode === 'garage' || currentMode === 'hangar' || currentMode === 'xsuit_forge') return true;
      return currentTheme !== 'himachal_ridge';
    },
    isUsingBackdropPlate() {
      const k = getActivePlateKey();
      return Boolean(k && plateLoaded[k]);
    },
    getBackdropTexture() {
      const k = getActivePlateKey();
      if (!k || !plateLoaded[k]) return null;
      return plateTexMap[k];
    },
    getTurntable() {
      return turntable;
    },
    update(dt, elapsed) {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      if (plateOverlayGroup.visible && plateMotes.visible) {
        const k = getActivePlateKey();
        const isFalling = k === 'golden_waterfall';
        const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < moteCount; i++) {
          let x = motePos[i * 3];
          let y = motePos[i * 3 + 1];
          if (isFalling) {
            x -= safeDt * 0.38;
            y -= safeDt * 0.30;
            if (y < 0.08 || x < -4.4) {
              x = 0.8 + (((i * 29) % 100) / 100) * 4.2;
              y = 2.9 + (((i * 17) % 100) / 100) * 1.1;
            }
          } else {
            x += Math.sin(elapsed * 0.9 + i * 1.7) * safeDt * 0.16;
            y += safeDt * (k === 'twilight_citadel' ? 0.42 : 0.24);
            if (y > 3.6) {
              x = (((i * 53) % 100) / 100) * 7.6 - 3.8;
              y = 0.12 + (((i * 13) % 100) / 100) * 0.45;
            }
          }
          motePos[i * 3] = x + Math.sin(elapsed * 1.8 + i) * 0.003;
          motePos[i * 3 + 1] = y;
        }
        attr.needsUpdate = true;
      }
      if (waterfallGroup.visible) {
        waterfallMat.uniforms.uTime.value = elapsed;
        const attr = petalGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < petalCount; i++) {
          let x = petalPos[i * 3] - safeDt * 0.42;
          let y = petalPos[i * 3 + 1] - safeDt * 0.34;
          if (y < 0.05 || x < -4.2) {
            x = 2.0 + ((i * 29) % 100) / 100 * 4.8;
            y = 3.2 + ((i * 17) % 100) / 100 * 1.4;
          }
          petalPos[i * 3] = x + Math.sin(elapsed * 2 + i) * 0.004;
          petalPos[i * 3 + 1] = y;
        }
        attr.needsUpdate = true;
      }
      if (shrineGroup.visible) {
        planetRing.rotation.z = elapsed * 0.03;
      }
      if (garageGroup.visible) {
        turntable.rotation.y += safeDt * 0.16;
      }
      if (hangarGroup.visible) {
        hangarHalo.rotation.z = elapsed * 0.45;
      }
    },
    dispose() {
      syncPlateVis = null;
      for (const tex of Object.values(skyTexMap)) tex.dispose();
      for (const tex of Object.values(plateTexMap)) tex.dispose();
      softMoteTex.dispose();
      disposeHierarchy(group);
    },
  };
}
