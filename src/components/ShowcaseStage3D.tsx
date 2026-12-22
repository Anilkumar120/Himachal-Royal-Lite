import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createBalancedStudioEnvScene } from '../game/lobbyThemes.ts';
import { RP_RARITY_META, type SkinRarity } from '../shared/types.ts';
import {
  buildRewardModel3D,
  disposeObject3D,
  isSoftwareWebGL,
  type BuiltRewardModel,
  type RewardVisualSpec,
} from '../game/rewardPreview3d.ts';
import { onGlbTemplatesReady } from '../game/glbCharacter.ts';

export interface ShowcaseStage3DProps {
  spec: RewardVisualSpec;
  /** Unique string identifying the active model (triggers clean swap only when changed) */
  specKey: string;
  rarity?: SkinRarity;
  /** 'left' frames the hero at ~26-29% from the left edge so the Royale Pass grid sits cleanly on the right */
  align?: 'left' | 'center';
  zoomed?: boolean;
  /** Increment to trigger a subtle pedestal ring flare & flourish spin */
  flourishKey?: number;
  /** Pause rendering while a full-screen cinematic overlay owns the viewport */
  paused?: boolean;
  isRotatedPortrait?: boolean;
  className?: string;
}

export const ShowcaseStage3D: React.FC<ShowcaseStage3DProps> = ({
  spec,
  specKey,
  rarity = 'Mythic',
  align = 'left',
  zoomed = false,
  flourishKey = 0,
  paused = false,
  isRotatedPortrait = false,
  className = 'h-full w-full',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const specRef = useRef(spec);
  specRef.current = spec;
  const alignRef = useRef(align);
  alignRef.current = align;
  const zoomedRef = useRef(zoomed);
  zoomedRef.current = zoomed;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const rotatedRef = useRef(isRotatedPortrait);
  rotatedRef.current = isRotatedPortrait;
  const rarityHexRef = useRef<number>(RP_RARITY_META[rarity].num);
  rarityHexRef.current = RP_RARITY_META[rarity].num;

  const swapModelRef = useRef<(() => void) | null>(null);
  const flourishRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    const software = isSoftwareWebGL(renderer.getContext());
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, software ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setClearColor(0x070b14, 1);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.055);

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
    scene.environmentIntensity = 0.96;

    const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 80);

    // Three-point dramatic studio lighting + cool gothic Himalayan rim
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.68);
    const keyLight = new THREE.DirectionalLight(0xffe9c8, 1.85);
    keyLight.position.set(2.8, 4.6, 3.8);
    const rimLight = new THREE.DirectionalLight(rarityHexRef.current, 1.9);
    rimLight.position.set(-3.2, 2.6, -2.8);
    const backFill = new THREE.PointLight(0xef4444, 1.4, 9);
    backFill.position.set(-1.6, 0.9, -2.8);
    const heroSpot = new THREE.SpotLight(0xfff7ed, 2.8, 12, Math.PI * 0.32, 0.65, 1.4);
    heroSpot.position.set(0.6, 5.2, 2.2);
    scene.add(hemi, keyLight, rimLight, backFill, heroSpot);

    // Dark wet-stone reflective-feel floor & hexagonal glowing podium
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a101d,
      roughness: 0.28,
      metalness: 0.65,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.14;
    scene.add(floor);

    const podiumGroup = new THREE.Group();
    const outerPodiumMat = new THREE.MeshStandardMaterial({
      color: 0x161f32,
      metalness: 0.82,
      roughness: 0.24,
    });
    const innerPodiumMat = new THREE.MeshStandardMaterial({
      color: 0x0c1322,
      metalness: 0.72,
      roughness: 0.18,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: rarityHexRef.current,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const outerHex = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.24, 0.14, 6), outerPodiumMat);
    outerHex.position.y = -0.07;
    const innerHex = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.94, 0.025, 6), innerPodiumMat);
    innerHex.position.y = 0.008;
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 0.985, 6), ringMat);
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.rotation.z = Math.PI / 6;
    glowRing.position.y = 0.012;
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.26, 1.295, 48),
      new THREE.MeshBasicMaterial({
        color: rarityHexRef.current,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = -0.132;
    const burstRingMat = new THREE.MeshBasicMaterial({
      color: rarityHexRef.current,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const burstRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.92, 6), burstRingMat);
    burstRing.rotation.x = -Math.PI / 2;
    burstRing.position.y = 0.02;
    podiumGroup.add(outerHex, innerHex, glowRing, outerRing, burstRing);
    scene.add(podiumGroup);

    // Subtle atmospheric distant gothic/Himalayan silhouette peaks & arch pillars
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.92,
      metalness: 0.08,
    });
    const bgGroup = new THREE.Group();
    const peakSpecs = [
      { x: -4.2, z: -8.5, r: 2.8, h: 6.4 },
      { x: -1.1, z: -10.2, r: 3.6, h: 8.2 },
      { x: 2.8, z: -9.4, r: 3.2, h: 7.1 },
      { x: 6.4, z: -8.8, r: 2.9, h: 6.0 },
      { x: -7.0, z: -7.8, r: 2.4, h: 5.2 },
    ];
    for (const ps of peakSpecs) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(ps.r, ps.h, 5), peakMat);
      m.position.set(ps.x, ps.h * 0.5 - 0.8, ps.z);
      m.rotation.y = ps.x * 0.4;
      bgGroup.add(m);
    }
    // Tall dark monolith pillars flanking the showcase stage (echoing gothic cathedral ref)
    const slitMat = new THREE.MeshBasicMaterial({
      color: rarityHexRef.current,
      transparent: true,
      opacity: 0.22,
    });
    for (const px of [-2.45, 2.45]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, 0.42), outerPodiumMat);
      pillar.position.set(px, 2.9, -4.4);
      const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 3.4), slitMat);
      slit.position.set(px, 2.6, -4.18);
      bgGroup.add(pillar, slit);
    }
    scene.add(bgGroup);

    // Rising additive ember / snow-spark particles
    const particleCount = software ? 55 : 115;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    const pPhases = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 6.4;
      pPositions[i * 3 + 1] = Math.random() * 3.8;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5.2 - 0.4;
      pSpeeds[i] = 0.24 + Math.random() * 0.42;
      pPhases[i] = Math.random() * Math.PI * 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfb923c,
      size: 0.048,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const embers = new THREE.Points(pGeo, pMat);
    scene.add(embers);

    // Turntable pivot holding current 3D reward model
    const stagePivot = new THREE.Group();
    scene.add(stagePivot);

    let activeModel: BuiltRewardModel | null = null;
    let targetYaw = 0.14;
    let currentYaw = 0.14;
    let currentRadius = 2.95;
    let currentTargetY = 0.96;
    let desiredRadius = 2.95;
    let desiredTargetY = 0.96;
    let flourishT = 1;
    let autoSpinIdle = 0;
    let dragging = false;
    let lastClientX = 0;
    let lastClientY = 0;

    const triggerFlourish = () => {
      flourishT = 0;
      targetYaw += Math.PI * 0.16;
    };
    flourishRef.current = triggerFlourish;

    const swapModel = () => {
      if (activeModel) {
        stagePivot.remove(activeModel.group);
        activeModel.dispose();
        activeModel = null;
      }
      const next = buildRewardModel3D(specRef.current);
      activeModel = next;
      stagePivot.add(next.group);
      desiredRadius = next.defaultRadius;
      desiredTargetY = next.targetY;
      targetYaw = next.initialYaw ?? 0.14;
      currentYaw = targetYaw - 0.35;
      flourishT = 0;
      autoSpinIdle = 0;
    };
    let disposed = false;
    swapModelRef.current = swapModel;
    swapModel();
    let glbReadySubscribed = false;
    const unsubGlb = onGlbTemplatesReady(() => {
      if (glbReadySubscribed && !disposed) swapModel();
    });
    glbReadySubscribed = true;

    // Pointer drag 360° orbit (respecting 90° CSS portrait rotation)
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      autoSpinIdle = -3.5;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = rotatedRef.current ? e.clientY - lastClientY : e.clientX - lastClientX;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      targetYaw += dx * 0.011;
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    let viewW = 1280;
    let viewH = 720;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      // When root is rotated 90deg clockwise, clientWidth/clientHeight reflect logical box!
      const w = Math.max(120, Math.round(host.clientWidth || rect.width || 640));
      const h = Math.max(120, Math.round(host.clientHeight || rect.height || 360));
      viewW = w;
      viewH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const tmpColor = new THREE.Color();
    const lookTarget = new THREE.Vector3();
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const scheduleNext = () => {
      if (disposed) return;
      if (pausedRef.current) {
        timerId = window.setTimeout(() => {
          lastTime = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }, 160);
        return;
      }
      if (software) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 18);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!pausedRef.current) {
        elapsed += dt;
        autoSpinIdle += dt;

        // Smooth rarity color interpolation across lighting & podium
        tmpColor.setHex(rarityHexRef.current);
        rimLight.color.lerp(tmpColor, Math.min(1, dt * 6));
        ringMat.color.lerp(tmpColor, Math.min(1, dt * 6));
        (outerRing.material as THREE.MeshBasicMaterial).color.lerp(tmpColor, Math.min(1, dt * 6));
        slitMat.color.lerp(tmpColor, Math.min(1, dt * 6));
        backFill.color.lerp(tmpColor, Math.min(1, dt * 4));
        pMat.color.lerp(tmpColor, Math.min(1, dt * 3));

        // Gentle showcase auto-orbit for non-operator items (or very slow sway for operator)
        if (!dragging && autoSpinIdle > 1.2) {
          const isOperator =
            specRef.current.kind === 'emote' ||
            (specRef.current.kind === 'skin' && (activeModel?.targetY ?? 0) > 0.95 && activeModel?.zoomTargetY === 1.38);
          targetYaw += dt * (isOperator ? 0.14 : 0.36);
        }

        currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 6.5, dt);
        stagePivot.rotation.y = currentYaw;
        glowRing.rotation.z = Math.PI / 6 + elapsed * 0.18;

        // Pedestal flourish burst ring
        if (flourishT < 1) {
          flourishT = Math.min(1, flourishT + dt * 1.9);
          const ease = 1 - Math.pow(1 - flourishT, 3);
          burstRing.scale.setScalar(1 + ease * 1.35);
          burstRingMat.opacity = (1 - ease) * 0.72;
          burstRingMat.color.copy(ringMat.color);
        } else {
          burstRingMat.opacity = 0;
        }

        // Camera zoom & left-offset framing (keeps hero at ~26-29% from left on landscape!)
        const isZoom = zoomedRef.current;
        const rGoal = isZoom ? activeModel?.zoomRadius ?? desiredRadius * 0.62 : desiredRadius;
        const yGoal = isZoom ? activeModel?.zoomTargetY ?? desiredTargetY + 0.25 : desiredTargetY;
        const aspect = viewW / Math.max(1, viewH);
        const radiusAdjust = aspect < 1.55 ? 1.12 : 1.0;
        currentRadius = THREE.MathUtils.damp(currentRadius, rGoal * radiusAdjust, 5.5, dt);
        currentTargetY = THREE.MathUtils.damp(currentTargetY, yGoal, 5.5, dt);

        if (alignRef.current === 'left') {
          const shiftX = Math.max(0.45, Math.min(1.05, aspect * 0.42)) * (currentRadius / 2.95);
          camera.setViewOffset(viewW, viewH, viewW * 0.21, 0, viewW, viewH);
          lookTarget.set(shiftX * 0.04, currentTargetY, 0);
        } else {
          camera.clearViewOffset();
          lookTarget.set(0, currentTargetY, 0);
        }
        camera.position.set(0, currentTargetY + (isZoom ? 0.12 : 0.26), currentRadius);
        camera.lookAt(lookTarget);

        // Animate active model & rising embers
        activeModel?.update?.(dt, elapsed);
        const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < particleCount; i++) {
          let y = posAttr.getY(i) + pSpeeds[i] * dt;
          if (y > 3.8) y = 0.0;
          const x = posAttr.getX(i) + Math.sin(elapsed * 0.9 + pPhases[i]) * dt * 0.14;
          posAttr.setXY(i, x > 3.2 ? -3.2 : x < -3.2 ? 3.2 : x, y);
        }
        posAttr.needsUpdate = true;

        renderer.render(scene, camera);
      }

      scheduleNext();
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      unsubGlb();
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      swapModelRef.current = null;
      flourishRef.current = null;
      if (activeModel) {
        stagePivot.remove(activeModel.group);
        activeModel.dispose();
        activeModel = null;
      }
      disposeObject3D(podiumGroup);
      disposeObject3D(bgGroup);
      disposeObject3D(floor);
      pGeo.dispose();
      pMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    swapModelRef.current?.();
  }, [specKey]);

  useEffect(() => {
    if (flourishKey > 0) flourishRef.current?.();
  }, [flourishKey]);

  return (
    <div ref={containerRef} className={`relative overflow-hidden bg-[#070b14] ${className}`}>
      {contextLost && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-900 via-[#0a1020] to-black" />
      )}
    </div>
  );
};
