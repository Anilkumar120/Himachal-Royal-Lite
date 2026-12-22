import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { createBalancedStudioEnvScene } from '../game/lobbyThemes.ts';
import { Check, ChevronRight, Grid2x2, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  ALL_SKIN_CATALOG,
  RP_RARITY_META,
  isFemaleCreature,
  type CreatureId,
  type EquippedSkins,
  type GrantedReward,
  type SkinRarity,
  type WeaponId,
} from '../shared/types.ts';
import {
  buildAnimatedCrate3D,
  buildRewardModel3D,
  disposeObject3D,
  isSoftwareWebGL,
  type AnimatedCrateRig,
  type BuiltRewardModel,
  type RewardVisualSpec,
} from '../game/rewardPreview3d.ts';
import { onGlbTemplatesReady } from '../game/glbCharacter.ts';
import { gameAudio } from '../game/audio.ts';
import { RewardThumb } from './RewardThumb.tsx';

export type CinematicMode =
  | 'crate_classic'
  | 'crate_premium'
  | 'spin'
  | 'pass_upgrade'
  | 'claim';

export interface CinematicRewardModalProps {
  rewards: GrantedReward[];
  mode: CinematicMode;
  titleOverride?: string;
  currentCreatureId: CreatureId;
  equippedSkins: EquippedSkins;
  preferredWeapon: WeaponId;
  onEquipReward: (reward: GrantedReward) => void;
  onOpenAgain?: () => void;
  openAgainLabel?: string;
  onClose: () => void;
  isRotatedPortrait?: boolean;
}

const RARITY_ORDER: Record<SkinRarity, number> = {
  Common: 0,
  Rare: 1,
  Epic: 2,
  Mythic: 3,
  Conqueror: 4,
};

function canEquipReward(r: GrantedReward): boolean {
  if (r.kind === 'skin' && r.skinId && r.skinId !== 'xsuit_none') return true;
  if (r.kind === 'vehicle_skin' && r.vehicleSkinId) return true;
  return false;
}

export const CinematicRewardModal: React.FC<CinematicRewardModalProps> = ({
  rewards,
  mode,
  titleOverride,
  currentCreatureId,
  equippedSkins,
  preferredWeapon,
  onEquipReward,
  onOpenAgain,
  openAgainLabel = 'Open Again',
  onClose,
  isRotatedPortrait = false,
}) => {
  const sortedRewards = useMemo(() => {
    return [...rewards].sort(
      (a, b) => (RARITY_ORDER[b.rarity] ?? 0) - (RARITY_ORDER[a.rarity] ?? 0)
    );
  }, [rewards]);

  const skipIntro = useMemo(() => {
    if (mode === 'claim') return true;
    try {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }, [mode]);

  const [phase, setPhase] = useState<'intro' | 'burst' | 'reveal'>(skipIntro ? 'burst' : 'intro');
  const [activeIdx, setActiveIdx] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [equippedIds, setEquippedIds] = useState<Record<string, boolean>>({});
  const [flashKey, setFlashKey] = useState(0);

  const activeReward = sortedRewards[Math.min(activeIdx, Math.max(0, sortedRewards.length - 1))];
  const rarityMeta = RP_RARITY_META[activeReward?.rarity ?? 'Mythic'];

  const activeSpec: RewardVisualSpec = useMemo(() => {
    if (!activeReward) {
      return { kind: 'coins', amount: 100, rarity: 'Rare' };
    }
    const skin = activeReward.skinId
      ? ALL_SKIN_CATALOG.find((s) => s.id === activeReward.skinId)
      : undefined;
    let previewCreature = currentCreatureId;
    if (skin?.gender === 'female' && !isFemaleCreature(currentCreatureId)) {
      previewCreature = skin.linkedCreatureId ?? 'woman_solar_valkyrie';
    } else if (skin?.gender === 'male' && isFemaleCreature(currentCreatureId)) {
      previewCreature = skin.linkedCreatureId ?? 'commando';
    }
    return {
      kind: activeReward.kind,
      skinId: activeReward.skinId,
      vehicleSkinId: activeReward.vehicleSkinId,
      vehicleKind: activeReward.vehicleKind,
      emoteId: activeReward.emoteId,
      creatureId: previewCreature,
      equippedSkins,
      preferredWeapon,
      amount: activeReward.amount,
      rarity: activeReward.rarity,
      isRebate: activeReward.label.toLowerCase().includes('rebate'),
    };
  }, [activeReward, currentCreatureId, equippedSkins, preferredWeapon]);

  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const specRef = useRef(activeSpec);
  specRef.current = activeSpec;
  const rarityNumRef = useRef(rarityMeta.num);
  rarityNumRef.current = rarityMeta.num;
  const rotatedRef = useRef(isRotatedPortrait);
  rotatedRef.current = isRotatedPortrait;
  const swapRevealRef = useRef<(() => void) | null>(null);
  const burstTriggerRef = useRef<(() => void) | null>(null);

  // Trigger audio cues for phase transitions
  useEffect(() => {
    if (!activeReward) return;
    if (phase === 'intro') {
      gameAudio.playCrateRumble(1.0);
    } else if (phase === 'burst') {
      setFlashKey((k) => k + 1);
      burstTriggerRef.current?.();
      if (mode === 'pass_upgrade') {
        gameAudio.playPassUpgrade(Boolean(titleOverride?.toLowerCase().includes('plus')));
      } else {
        gameAudio.playRewardReveal(activeReward.rarity);
      }
    }
  }, [phase, activeReward, mode, titleOverride]);

  // Swap revealed 3D reward model when stepping between multi-pull rewards
  const activeKey = `${activeIdx}:${activeReward?.id ?? ''}`;
  useEffect(() => {
    if (phase === 'reveal') {
      swapRevealRef.current?.();
    }
  }, [activeKey, phase]);

  // Three.js cinematic crate + VFX burst + 3D reward reveal stage
  useEffect(() => {
    const host = stageHostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setPhase('reveal');
      return;
    }

    const software = isSoftwareWebGL(renderer.getContext());
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, software ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setClearColor(0x050811, 1);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setPhase('reveal');
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050811);
    scene.fog = new THREE.FogExp2(0x050811, 0.045);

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

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 80);
    camera.position.set(0, 1.35, 3.6);

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 0.8);
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.5);
    keyLight.position.set(2.4, 4.8, 3.6);
    const rimLight = new THREE.DirectionalLight(rarityNumRef.current, 2.4);
    rimLight.position.set(-2.8, 2.8, -2.6);
    const burstLight = new THREE.PointLight(rarityNumRef.current, 3.0, 10);
    burstLight.position.set(0, 1.2, 0.4);
    scene.add(hemi, keyLight, rimLight, burstLight);

    // Podium
    const podium = new THREE.Group();
    const baseHex = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.32, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0x161f32, metalness: 0.84, roughness: 0.22 })
    );
    baseHex.position.y = -0.07;
    const pedRingMat = new THREE.MeshBasicMaterial({
      color: rarityNumRef.current,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const pedRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.03, 6), pedRingMat);
    pedRing.rotation.x = -Math.PI / 2;
    pedRing.position.y = 0.012;
    podium.add(baseHex, pedRing);
    scene.add(podium);

    // Vertical light pillar beam
    const beamMat = new THREE.MeshBasicMaterial({
      color: rarityNumRef.current,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.08, 7.5, 24, 1, true), beamMat);
    beam.position.y = 3.75;
    scene.add(beam);

    // Dual expanding 3D shockwave rings
    const ringMatA = new THREE.MeshBasicMaterial({
      color: rarityNumRef.current,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMatB = ringMatA.clone();
    const shockA = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.032, 10, 48), ringMatA);
    shockA.rotation.x = Math.PI / 2;
    shockA.position.y = 0.45;
    const shockB = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.022, 10, 6), ringMatB);
    shockB.rotation.x = Math.PI / 2;
    shockB.position.y = 0.55;
    scene.add(shockA, shockB);

    // Burst sparks & embers
    const sparkCount = software ? 90 : 185;
    const sPos = new Float32Array(sparkCount * 3);
    const sVel = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sPos[i * 3] = 0;
      sPos[i * 3 + 1] = -20;
      sPos[i * 3 + 2] = 0;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.068,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparks = new THREE.Points(sGeo, sMat);
    scene.add(sparks);

    // Crate rig for intro & burst
    const isPremCrate = mode === 'crate_premium' || mode === 'pass_upgrade' || mode === 'spin';
    let crateRig: AnimatedCrateRig | null = null;
    if (!skipIntro) {
      crateRig = buildAnimatedCrate3D(isPremCrate ? 'premium' : 'classic', rarityNumRef.current);
      crateRig.group.rotation.y = 0.36;
      crateRig.group.position.y = 2.8;
      scene.add(crateRig.group);
    }

    // Reveal pivot holding the actual 3D reward
    const revealPivot = new THREE.Group();
    scene.add(revealPivot);
    let rewardModel: BuiltRewardModel | null = null;
    let rewardRiseT = 0;
    let userYaw = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const loadRevealModel = () => {
      if (rewardModel) {
        revealPivot.remove(rewardModel.group);
        rewardModel.dispose();
        rewardModel = null;
      }
      rewardModel = buildRewardModel3D(specRef.current);
      revealPivot.add(rewardModel.group);
      rewardRiseT = 0;
      userYaw = rewardModel.initialYaw ?? 0.14;
      revealPivot.scale.setScalar(0.01);
    };
    let disposed = false;
    swapRevealRef.current = loadRevealModel;
    let glbReadySubscribed = false;
    const unsubGlb = onGlbTemplatesReady(() => {
      if (glbReadySubscribed && !disposed && (phaseRef.current === 'burst' || phaseRef.current === 'reveal')) {
        loadRevealModel();
      }
    });
    glbReadySubscribed = true;

    let burstAge = 10;
    const launchBurst = () => {
      burstAge = 0;
      sMat.color.setHex(rarityNumRef.current).lerp(new THREE.Color(0xffffff), 0.32);
      const attr = sGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        attr.setXYZ(i, (Math.random() - 0.5) * 0.28, 0.5, (Math.random() - 0.5) * 0.28);
        const theta = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 4.4;
        const up = 1.6 + Math.random() * 4.2;
        sVel[i * 3] = Math.cos(theta) * speed;
        sVel[i * 3 + 1] = up;
        sVel[i * 3 + 2] = Math.sin(theta) * speed;
      }
      attr.needsUpdate = true;
      loadRevealModel();
    };
    burstTriggerRef.current = launchBurst;
    if (skipIntro) {
      launchBurst();
    }

    const onDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'reveal') return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = rotatedRef.current ? e.clientY - lastY : e.clientX - lastX;
      lastX = e.clientX;
      lastY = e.clientY;
      userYaw += dx * 0.012;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(120, Math.round(host.clientWidth || rect.width || 640));
      const h = Math.max(120, Math.round(host.clientHeight || rect.height || 360));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let camZ = 3.6;
    let camY = 1.35;
    let lookY = 0.8;
    const tmpCol = new THREE.Color();

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      tmpCol.setHex(rarityNumRef.current);
      rimLight.color.lerp(tmpCol, Math.min(1, dt * 8));
      pedRingMat.color.lerp(tmpCol, Math.min(1, dt * 8));
      beamMat.color.copy(pedRingMat.color);
      ringMatA.color.copy(pedRingMat.color);
      ringMatB.color.setHex(0xffffff).lerp(pedRingMat.color, 0.5);
      burstLight.color.copy(pedRingMat.color);

      pedRing.rotation.z = elapsed * 0.4;

      if (phaseRef.current === 'intro' && crateRig) {
        if (elapsed < 0.36) {
          // Crisp gravity drop with bounce
          const t = elapsed / 0.36;
          crateRig.group.position.y = (1 - t * t) * 2.8;
          crateRig.group.rotation.y = 0.36 + (1 - t) * 0.6;
        } else {
          const rumbleT = (elapsed - 0.36) / 0.68;
          const shake = Math.min(1, rumbleT) * 0.055;
          crateRig.group.position.set(
            Math.sin(elapsed * 64) * shake,
            Math.abs(Math.sin(elapsed * 42)) * shake * 0.7,
            Math.cos(elapsed * 58) * shake
          );
          crateRig.group.rotation.z = Math.sin(elapsed * 54) * shake * 1.4;
          crateRig.seamMat.emissiveIntensity = 1.2 + rumbleT * 4.5;
          crateRig.glowLight.intensity = 2.0 + rumbleT * 7.0;
          beamMat.opacity = rumbleT * 0.24;
          camZ = THREE.MathUtils.damp(camZ, 2.75, 4, dt);
          camY = THREE.MathUtils.damp(camY, 1.0, 4, dt);
          lookY = THREE.MathUtils.damp(lookY, 0.48, 5, dt);
        }
        if (elapsed >= 1.04) {
          phaseRef.current = 'burst';
          setPhase('burst');
        }
      } else {
        // Burst & reveal
        burstAge += dt;
        if (crateRig) {
          crateRig.lidPivot.rotation.x = THREE.MathUtils.damp(crateRig.lidPivot.rotation.x, -2.25, 11, dt);
          const fade = Math.max(0, 1 - burstAge * 2.1);
          crateRig.group.scale.setScalar(0.4 + fade * 0.6);
          crateRig.group.position.y = -(1 - fade) * 1.1;
          crateRig.glowLight.intensity = fade * 10;
          if (fade <= 0.01) {
            scene.remove(crateRig.group);
            crateRig.dispose();
            crateRig = null;
          }
        }

        if (phaseRef.current === 'burst' && burstAge >= 0.36) {
          phaseRef.current = 'reveal';
          setPhase('reveal');
        }

        // Shockwave rings
        const rA = Math.min(1, burstAge / 0.65);
        shockA.scale.setScalar(0.6 + rA * 5.2);
        ringMatA.opacity = (1 - rA) * (1 - rA) * 0.9;
        const rB = Math.min(1, Math.max(0, (burstAge - 0.08) / 0.72));
        shockB.scale.setScalar(0.5 + rB * 6.0);
        shockB.rotation.z = burstAge * 1.2;
        ringMatB.opacity = (1 - rB) * (1 - rB) * 0.75;

        // Vertical beam fades to atmospheric halo behind revealed item
        const beamPulse = burstAge < 0.25 ? 0.62 : 0.14 + Math.max(0, 0.48 * (1 - (burstAge - 0.25) / 0.8));
        beamMat.opacity = beamPulse;
        burstLight.intensity = burstAge < 0.2 ? 9.5 : 2.6 + Math.max(0, 6.5 * (1 - (burstAge - 0.2) / 0.7));

        // Update burst sparks
        if (burstAge < 2.2) {
          const attr = sGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < sparkCount; i++) {
            sVel[i * 3 + 1] -= 3.6 * dt;
            attr.setXYZ(
              i,
              attr.getX(i) + sVel[i * 3] * dt,
              attr.getY(i) + sVel[i * 3 + 1] * dt,
              attr.getZ(i) + sVel[i * 3 + 2] * dt
            );
          }
          attr.needsUpdate = true;
          sMat.opacity = Math.max(0, 1 - burstAge / 1.9);
        } else {
          sMat.opacity = 0;
        }

        // Rise revealed 3D reward smoothly
        if (rewardModel) {
          rewardRiseT = Math.min(1, rewardRiseT + dt * 2.4);
          const easeOutBack = 1 + 2.1 * Math.pow(rewardRiseT - 1, 3) + 1.1 * Math.pow(rewardRiseT - 1, 2);
          revealPivot.scale.setScalar(Math.max(0.01, easeOutBack));
          revealPivot.position.y = (1 - rewardRiseT) * -0.45;
          if (!dragging) userYaw += dt * 0.48;
          revealPivot.rotation.y = THREE.MathUtils.damp(revealPivot.rotation.y, userYaw, 7, dt);
          rewardModel.update?.(dt, elapsed);

          camZ = THREE.MathUtils.damp(camZ, rewardModel.defaultRadius * 1.16, 4.5, dt);
          camY = THREE.MathUtils.damp(camY, rewardModel.targetY + 0.16, 4.5, dt);
          lookY = THREE.MathUtils.damp(lookY, rewardModel.targetY - 0.08, 4.5, dt);
        }
      }

      camera.position.set(0, camY, camZ);
      camera.lookAt(0, lookY, 0);
      renderer.render(scene, camera);

      if (software) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 18);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      unsubGlb();
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      if (crateRig) crateRig.dispose();
      if (rewardModel) rewardModel.dispose();
      disposeObject3D(podium);
      disposeObject3D(beam);
      disposeObject3D(shockA);
      disposeObject3D(shockB);
      sGeo.dispose();
      sMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [mode, skipIntro]);

  if (!activeReward) return null;

  const skinSpec = activeReward.skinId
    ? ALL_SKIN_CATALOG.find((s) => s.id === activeReward.skinId)
    : undefined;
  const equippable = canEquipReward(activeReward);
  const rewardEquipKey = activeReward.skinId ?? activeReward.vehicleSkinId ?? activeReward.id;
  const isAlreadyEquipped =
    Boolean(equippedIds[rewardEquipKey]) ||
    (skinSpec && equippedSkins[skinSpec.category] === skinSpec.id);

  const currentlyFemale = isFemaleCreature(currentCreatureId);
  const willSwitchGender =
    (skinSpec?.gender === 'female' && !currentlyFemale) ||
    (skinSpec?.gender === 'male' && currentlyFemale);

  const equipLabel = isAlreadyEquipped
    ? 'Equipped'
    : willSwitchGender
    ? skinSpec?.gender === 'female'
      ? 'Equip & Switch to Girl'
      : 'Equip & Switch to Man'
    : 'Equip Now';

  const handleEquip = (r: GrantedReward) => {
    gameAudio.playUiClick();
    onEquipReward(r);
    const k = r.skinId ?? r.vehicleSkinId ?? r.id;
    setEquippedIds((prev) => ({ ...prev, [k]: true }));
  };

  const handleSkip = () => {
    gameAudio.playUiClick();
    if (phase === 'intro') {
      phaseRef.current = 'burst';
      setPhase('burst');
    } else {
      phaseRef.current = 'reveal';
      setPhase('reveal');
    }
  };

  const headerKicker =
    titleOverride ??
    (mode === 'crate_premium'
      ? 'PREMIUM SUPPLY CRATE'
      : mode === 'crate_classic'
      ? 'CLASSIC SUPPLY CRATE'
      : mode === 'spin'
      ? 'LUCKY SPIN REWARD'
      : mode === 'pass_upgrade'
      ? 'ROYALE PASS ACTIVATED'
      : 'REWARD ACQUIRED');

  return (
    <div className="fixed inset-0 z-[80] h-full w-full overflow-hidden bg-[#050811] text-slate-100">
      {/* Live 3D VFX Stage */}
      <div ref={stageHostRef} className="absolute inset-0 h-full w-full" />

      {/* Radial Burst Flash */}
      {flashKey > 0 && (
        <div
          key={flashKey}
          className="hr-reveal-flash pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 48%, rgba(255,255,255,0.92) 0%, ${rarityMeta.glow} 38%, transparent 72%)`,
          }}
        />
      )}

      {/* Subtle top & bottom gradient scrims for text legibility (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#04070f]/95 via-[#04070f]/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#04070f] via-[#04070f]/80 to-transparent" />

      {/* Top Bar */}
      <div className="hr-safe-pad-tight absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold tracking-[0.22em] text-amber-300/90 uppercase">
            {headerKicker}
          </div>
          {sortedRewards.length > 1 && phase === 'reveal' && (
            <div className="text-[11px] font-semibold text-slate-300 tabular-nums">
              {showGrid
                ? `All ${sortedRewards.length} Rewards`
                : `Item ${activeIdx + 1} of ${sortedRewards.length}`}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {phase !== 'reveal' ? (
            <button
              type="button"
              onClick={handleSkip}
              className="whitespace-nowrap shrink-0 rounded border border-white/25 bg-slate-900/90 px-3 py-1.5 text-xs font-bold tracking-wider text-white uppercase hover:bg-slate-800"
            >
              Skip
            </button>
          ) : (
            <>
              {sortedRewards.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playUiClick();
                    setShowGrid((v) => !v);
                  }}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded border border-white/20 bg-slate-900/90 px-2.5 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-800"
                >
                  <Grid2x2 className="h-3.5 w-3.5" />
                  <span>{showGrid ? '3D View' : `View All (${sortedRewards.length})`}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  onClose();
                }}
                aria-label="Close reward reveal"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/20 bg-slate-900/90 text-slate-200 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Multi-reward Summary Grid */}
      {phase === 'reveal' && showGrid && (
        <div className="hr-safe-pad absolute inset-x-0 top-14 bottom-16 z-20 flex items-center justify-center overflow-hidden">
          <div className="hr-scroll-thin grid max-h-full w-full max-w-3xl grid-cols-3 wide:grid-cols-5 gap-2 overflow-y-auto rounded-lg border border-white/15 bg-[#090e1a]/95 p-3">
            {sortedRewards.map((r, idx) => {
              const rm = RP_RARITY_META[r.rarity];
              const isEq = canEquipReward(r);
              const eqKey = r.skinId ?? r.vehicleSkinId ?? r.id;
              const doneEq = Boolean(equippedIds[eqKey]);
              return (
                <div
                  key={`${r.id}_${idx}`}
                  onClick={() => {
                    gameAudio.playUiClick();
                    setActiveIdx(idx);
                    setShowGrid(false);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setActiveIdx(idx);
                      setShowGrid(false);
                    }
                  }}
                  className={`group flex cursor-pointer flex-col overflow-hidden rounded border bg-gradient-to-b ${rm.bgFrom} ${rm.bgTo} ${rm.border} p-1.5 transition hover:brightness-110`}
                >
                  <div className="relative aspect-square w-full">
                    <RewardThumb
                      kind={r.kind}
                      skinId={r.skinId}
                      vehicleSkinId={r.vehicleSkinId}
                      vehicleKind={r.vehicleKind}
                      emoteId={r.emoteId}
                      amount={r.amount}
                      rarity={r.rarity}
                      isRebate={r.label.toLowerCase().includes('rebate')}
                      eager
                    />
                    {r.amount > 1 && (
                      <span className="absolute right-0.5 bottom-0 rounded bg-black/75 px-1 text-[10px] font-bold text-white tabular-nums">
                        ×{r.amount}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-center text-[10px] font-bold text-white">
                    {r.label}
                  </div>
                  <div className={`text-center text-[9px] font-semibold uppercase ${rm.text}`}>
                    {r.isDuplicate && r.coinRefund ? `Dup +${r.coinRefund}C` : r.rarity}
                  </div>
                  {isEq && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEquip(r);
                      }}
                      className={`mt-1 w-full rounded py-0.5 text-[9px] font-bold uppercase ${
                        doneEq
                          ? 'bg-emerald-600/80 text-white'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      {doneEq ? 'Equipped' : 'Equip'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Reveal Info & Actions */}
      {phase === 'reveal' && (
        <div className="hr-safe-pad-tight hr-reveal-rise absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 pb-2 wide:pb-4">
          {!showGrid && (
            <div className="flex flex-col items-center text-center px-3">
              <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-[0.2em] uppercase">
                <span className={rarityMeta.text}>{activeReward.rarity}</span>
                {activeReward.source && (
                  <span className="text-slate-400">· {activeReward.source}</span>
                )}
                {skinSpec?.gender && skinSpec.gender !== 'unisex' && (
                  <span className="text-slate-200">
                    · Fits {skinSpec.gender === 'female' ? 'Girl / Woman' : 'Man / Boy'}
                  </span>
                )}
              </div>
              <h2 className="font-display text-2xl wide:text-4xl font-extrabold tracking-wide text-white uppercase leading-tight">
                {activeReward.label}
                {activeReward.amount > 1 && activeReward.kind !== 'coins'
                  ? ` ×${activeReward.amount}`
                  : ''}
              </h2>
              {activeReward.isDuplicate && activeReward.coinRefund ? (
                <div className="text-xs font-semibold text-amber-300 tabular-nums">
                  Already owned — converted to +{activeReward.coinRefund} Coins
                </div>
              ) : (
                <div className="text-[10px] text-slate-400">Drag 3D stage to inspect</div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            {!showGrid && equippable && (
              <button
                type="button"
                disabled={Boolean(isAlreadyEquipped)}
                onClick={() => handleEquip(activeReward)}
                className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-extrabold tracking-wider uppercase transition ${
                  isAlreadyEquipped
                    ? 'border border-emerald-400/50 bg-emerald-950/90 text-emerald-200'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {isAlreadyEquipped ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>{equipLabel}</span>
              </button>
            )}

            {!showGrid && sortedRewards.length > 1 && activeIdx < sortedRewards.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  setActiveIdx((i) => Math.min(sortedRewards.length - 1, i + 1));
                }}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded border border-white/25 bg-slate-900/95 px-4 py-2 text-xs font-bold tracking-wider text-white uppercase hover:bg-slate-800"
              >
                <span>
                  Next ({activeIdx + 1}/{sortedRewards.length})
                </span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}

            {onOpenAgain && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  onOpenAgain();
                }}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded border border-amber-400/60 bg-amber-950/90 px-4 py-2 text-xs font-bold tracking-wider text-amber-200 uppercase hover:bg-amber-900/90"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{openAgainLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                onClose();
              }}
              className="whitespace-nowrap shrink-0 rounded border border-white/30 bg-white px-5 py-2 text-xs font-extrabold tracking-wider text-slate-950 uppercase hover:bg-slate-200"
            >
              {equippable && !isAlreadyEquipped ? 'Continue' : 'Collect'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
