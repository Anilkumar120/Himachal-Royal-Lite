import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { EmoteId, PlayerPosture } from '../shared/types.ts';

export const DEFAULT_SAMPLE_SOLDIER_GLB_URL =
  'https://threejs.org/examples/models/gltf/Soldier.glb';

export type GlbAvatarSourceType = 'sample' | 'custom' | 'builtin';
export type GlbLoadStatus = 'idle' | 'loading' | 'ready' | 'fallback';

export interface GlbAvatarState {
  enabled: boolean;
  sourceType: GlbAvatarSourceType;
  sourceLabel: string;
  status: GlbLoadStatus;
  clipNames: string[];
  flip180: boolean;
  errorMessage?: string;
}

export interface GlbUpdateState {
  speedNorm: number;
  isShooting: boolean;
  posture: PlayerPosture;
  knocked: boolean;
  parachuting: boolean;
  freefalling: boolean;
  swimming: boolean;
  seated: boolean;
  peekLean: number;
  lobbyStance: boolean;
  timeSec: number;
  activeEmote?: EmoteId | null;
  emotePhaseSec?: number;
}

type ClipRole = 'idle' | 'walk' | 'run' | 'shoot';

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

let sharedLoader: GLTFLoader | null = null;
let cachedSampleTemplate: { scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null = null;

export function hasCachedSampleGltfTemplate(): boolean {
  return cachedSampleTemplate !== null;
}

export class GlbBotAnimator {
  public readonly root = new THREE.Group();
  private readonly orientPivot = new THREE.Group();
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Partial<Record<ClipRole, THREE.AnimationAction>> = {};
  private currentRole: ClipRole | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private shootHoldSec = 0;

  constructor(castShadow: boolean) {
    this.root.name = 'GlbBotRoot';
    this.root.visible = false;
    this.root.add(this.orientPivot);

    const template = cachedSampleTemplate;
    if (!template) {
      this.model = new THREE.Group();
      this.mixer = new THREE.AnimationMixer(this.model);
      return;
    }

    this.model = SkeletonUtils.clone(template.scene);
    this.model.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(this.model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const heightSpan = Number.isFinite(rawSize.y) && rawSize.y > 0.02 ? rawSize.y : 1.78;
    const normScale = THREE.MathUtils.clamp(1.78 / heightSpan, 0.01, 100);
    this.model.scale.multiplyScalar(normScale);
    this.model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(this.model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    this.model.position.x -= scaledCenter.x;
    this.model.position.z -= scaledCenter.z;
    this.model.position.y -= scaledBox.min.y;

    this.model.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = true;
      }
    });

    this.orientPivot.rotation.y = Math.PI;
    this.orientPivot.add(this.model);

    const clips = template.animations ?? [];
    this.mixer = new THREE.AnimationMixer(this.model);
    const idleClip =
      matchClip(clips, [/^idle$/i, /idle|stand|breath|wait/i], /tpose|t-pose/i) ??
      clips.find((c) => !/tpose|t-pose/i.test(c.name)) ??
      clips[0] ??
      null;
    const walkClip = matchClip(clips, [/^walk$/i, /walk|jog/i]);
    const runClip = matchClip(clips, [/^run$/i, /run|sprint|fast/i]) ?? walkClip;
    const shootClip = matchClip(clips, [/^shoot$/i, /shoot|fire|attack|rifle|aim|combat/i]);

    if (idleClip) this.actions.idle = this.mixer.clipAction(idleClip);
    if (walkClip) this.actions.walk = this.mixer.clipAction(walkClip);
    if (runClip) this.actions.run = this.mixer.clipAction(runClip);
    if (shootClip) this.actions.shoot = this.mixer.clipAction(shootClip);

    const startAction = this.actions.idle ?? this.actions.run ?? this.actions.walk;
    if (startAction) {
      startAction.reset().play();
      this.currentAction = startAction;
      this.currentRole = this.actions.idle ? 'idle' : this.actions.run ? 'run' : 'walk';
    }
  }

  public update(
    dt: number,
    opts: { speedNorm: number; knocked: boolean; posture: PlayerPosture; parachuting: boolean; peekLean: number; isShooting?: boolean }
  ): void {
    if (opts.isShooting) this.shootHoldSec = 0.22;
    else this.shootHoldSec = Math.max(0, this.shootHoldSec - dt);

    const spd = Math.min(1, Math.max(0, opts.speedNorm));
    const role: ClipRole =
      this.shootHoldSec > 0 && this.actions.shoot
        ? 'shoot'
        : spd > 0.45 && this.actions.run
        ? 'run'
        : spd > 0.06 && (this.actions.walk || this.actions.run)
        ? this.actions.walk
          ? 'walk'
          : 'run'
        : 'idle';

    const next = this.actions[role];
    if (next) {
      next.setEffectiveTimeScale(role === 'run' ? 0.78 + spd * 0.45 : 1);
      if (next !== this.currentAction || this.currentRole !== role) {
        next.reset().play();
        if (this.currentAction && this.currentAction !== next) {
          this.currentAction.crossFadeTo(next, 0.2, true);
        }
        this.currentAction = next;
        this.currentRole = role;
      }
    }
    this.mixer.update(dt);

    if (opts.knocked || opts.posture === 'prone') {
      this.orientPivot.rotation.set(Math.PI * 0.46, Math.PI, opts.peekLean * 0.08);
      this.orientPivot.position.set(0, 0.26, -0.35);
      this.orientPivot.scale.set(1, 1, 1);
    } else if (opts.parachuting) {
      this.orientPivot.rotation.set(0.08, Math.PI, opts.peekLean * 0.12);
      this.orientPivot.position.set(0, 0.06, 0);
      this.orientPivot.scale.set(1, 1, 1);
    } else if (opts.posture === 'crouch') {
      this.orientPivot.rotation.set(0.12, Math.PI, opts.peekLean * 0.2);
      this.orientPivot.position.set(-opts.peekLean * 0.04, -0.14, 0);
      this.orientPivot.scale.set(1, 0.78, 1);
    } else {
      this.orientPivot.rotation.set(0, Math.PI, opts.peekLean * 0.22);
      this.orientPivot.position.set(-opts.peekLean * 0.05, 0, 0);
      this.orientPivot.scale.set(1, 1, 1);
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.orientPivot.remove(this.model);
  }
}

function getSharedGltfLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const loader = new GLTFLoader();
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    draco.preload();
    loader.setDRACOLoader(draco);
  } catch {
    // Draco optional if CDN blocked or offline
  }
  sharedLoader = loader;
  return loader;
}

function disposeObjectSubtree(obj: THREE.Object3D): void {
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const rawMat = mesh.material;
    if (rawMat) {
      const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (const m of mats) {
        if (disposedMaterials.has(m)) continue;
        disposedMaterials.add(m);
        const std = m as unknown as Record<string, unknown>;
        for (const key of [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'aoMap',
          'emissiveMap',
          'bumpMap',
        ]) {
          const val = std[key];
          if (val && typeof val === 'object' && 'isTexture' in val) {
            const tex = val as THREE.Texture;
            if (!disposedTextures.has(tex)) {
              disposedTextures.add(tex);
              tex.dispose();
            }
          }
        }
        m.dispose();
      }
    }
  });
}

function matchClip(
  clips: THREE.AnimationClip[],
  patterns: RegExp[],
  exclude?: RegExp
): THREE.AnimationClip | null {
  for (const re of patterns) {
    const found = clips.find((c) => re.test(c.name) && !(exclude && exclude.test(c.name)));
    if (found) return found;
  }
  return null;
}

export class GlbCharacterController {
  public readonly root = new THREE.Group();
  private readonly orientPivot = new THREE.Group();
  private readonly muzzleAnchor = new THREE.Object3D();

  private activeModel: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Partial<Record<ClipRole, THREE.AnimationAction>> = {};
  private currentRole: ClipRole | null = null;
  private currentAction: THREE.AnimationAction | null = null;

  private spineBone: THREE.Object3D | null = null;
  private rightShoulderBone: THREE.Object3D | null = null;
  private rightArmBone: THREE.Object3D | null = null;
  private rightHandBone: THREE.Object3D | null = null;

  private loadSeq = 0;
  private castShadow: boolean;
  private shootHoldSec = 0;
  private shootBlend = 0;
  private onStateChange?: (state: GlbAvatarState) => void;

  private state: GlbAvatarState = {
    enabled: false,
    sourceType: 'sample',
    sourceLabel: 'Soldier.glb',
    status: 'idle',
    clipNames: [],
    flip180: true,
  };

  constructor(castShadow: boolean, onStateChange?: (state: GlbAvatarState) => void) {
    this.castShadow = castShadow;
    this.onStateChange = onStateChange;
    this.root.name = 'GlbCharacterRoot';
    this.root.visible = false;
    this.orientPivot.name = 'GlbOrientPivot';
    this.muzzleAnchor.position.set(0.14, 1.32, 0.72);
    this.root.add(this.orientPivot, this.muzzleAnchor);
  }

  public getState(): GlbAvatarState {
    return { ...this.state, clipNames: [...this.state.clipNames] };
  }

  public hasActiveModel(): boolean {
    return this.state.enabled && this.activeModel !== null;
  }

  private emitState(): void {
    this.onStateChange?.(this.getState());
  }

  public setCastShadow(castShadow: boolean): void {
    this.castShadow = castShadow;
    if (!this.activeModel) return;
    this.activeModel.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = castShadow;
      }
    });
  }

  public setFlip180(flip180: boolean): void {
    this.state.flip180 = flip180;
    this.orientPivot.rotation.y = flip180 ? Math.PI : 0;
    this.emitState();
  }

  public useBuiltinOperator(): void {
    this.loadSeq += 1;
    this.state.enabled = false;
    this.state.sourceType = 'builtin';
    this.state.status = this.activeModel ? 'ready' : 'idle';
    this.state.errorMessage = undefined;
    this.root.visible = false;
    this.emitState();
  }

  public enableExistingOrReload(
    loadSampleFallback: () => Promise<boolean>
  ): void {
    if (this.activeModel) {
      this.state.enabled = true;
      this.state.sourceType = this.state.sourceLabel === 'Soldier.glb' ? 'sample' : 'custom';
      this.state.status = 'ready';
      this.state.errorMessage = undefined;
      this.root.visible = true;
      this.emitState();
      return;
    }
    void loadSampleFallback();
  }

  public async loadFromUrl(
    url: string,
    label: string,
    autoFlip = true
  ): Promise<boolean> {
    const seq = ++this.loadSeq;
    this.state = {
      ...this.state,
      sourceType: 'sample',
      sourceLabel: label,
      status: 'loading',
      flip180: autoFlip,
      errorMessage: undefined,
    };
    this.emitState();

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (seq !== this.loadSeq) return false;
      this.state = {
        ...this.state,
        enabled: false,
        status: 'fallback',
        errorMessage: 'Offline — using built-in procedural soldier',
      };
      this.root.visible = false;
      this.emitState();
      return false;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7500);
    try {
      const response = await fetch(url, { signal: controller.signal, mode: 'cors' });
      window.clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const buffer = await response.arrayBuffer();
      if (seq !== this.loadSeq) return false;
      const gltf = await getSharedGltfLoader().parseAsync(buffer, '');
      if (seq !== this.loadSeq) {
        disposeObjectSubtree(gltf.scene);
        return false;
      }
      if (!cachedSampleTemplate) {
        cachedSampleTemplate = {
          scene: SkeletonUtils.clone(gltf.scene),
          animations: gltf.animations ?? [],
        };
      }
      this.installLoadedGltf(gltf, 'sample', label, autoFlip);
      return true;
    } catch (err) {
      window.clearTimeout(timeoutId);
      if (seq !== this.loadSeq) return false;
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Soldier.glb timed out — using built-in soldier'
          : 'Remote Soldier.glb unreachable — using built-in soldier';
      this.state = {
        ...this.state,
        enabled: false,
        status: 'fallback',
        errorMessage: message,
      };
      this.root.visible = false;
      this.emitState();
      return false;
    }
  }

  public async loadFromFile(file: File): Promise<boolean> {
    const seq = ++this.loadSeq;
    const prevEnabled = this.state.enabled;
    const prevSourceType = this.state.sourceType;
    const prevLabel = this.state.sourceLabel;
    const prevStatus = this.state.status;
    const prevFlip = this.state.flip180;

    this.state = {
      ...this.state,
      sourceType: 'custom',
      sourceLabel: file.name,
      status: 'loading',
      errorMessage: undefined,
    };
    this.emitState();

    const lower = file.name.toLowerCase();
    let blobUrl: string | null = null;
    try {
      const loader = getSharedGltfLoader();
      let gltf: GLTF;
      if (lower.endsWith('.gltf')) {
        blobUrl = URL.createObjectURL(file);
        gltf = await loader.loadAsync(blobUrl);
      } else {
        const buffer = await file.arrayBuffer();
        gltf = await loader.parseAsync(buffer, '');
      }
      if (seq !== this.loadSeq) {
        disposeObjectSubtree(gltf.scene);
        return false;
      }
      // Standard glTF 2.0 character exports typically face +Z; keep user toggleable via Flip 180°
      this.installLoadedGltf(gltf, 'custom', file.name, false);
      return true;
    } catch (err) {
      if (seq !== this.loadSeq) return false;
      const errMsg =
        err instanceof Error
          ? `Failed to load ${file.name}: ${err.message}`
          : `Invalid GLB/GLTF file: ${file.name}`;
      this.state = {
        ...this.state,
        enabled: prevEnabled,
        sourceType: this.activeModel ? prevSourceType : 'builtin',
        sourceLabel: this.activeModel ? prevLabel : 'Built-in Operator',
        status: this.activeModel ? prevStatus : 'fallback',
        flip180: prevFlip,
        errorMessage: errMsg,
      };
      this.root.visible = this.state.enabled && this.activeModel !== null;
      this.emitState();
      return false;
    } finally {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    }
  }

  private clearActiveModel(): void {
    if (this.mixer && this.activeModel) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.activeModel);
    }
    this.mixer = null;
    this.actions = {};
    this.currentRole = null;
    this.currentAction = null;
    this.spineBone = null;
    this.rightShoulderBone = null;
    this.rightArmBone = null;
    this.rightHandBone = null;
    if (this.activeModel) {
      this.orientPivot.remove(this.activeModel);
      disposeObjectSubtree(this.activeModel);
      this.activeModel = null;
    }
  }

  private installLoadedGltf(
    gltf: GLTF,
    sourceType: GlbAvatarSourceType,
    sourceLabel: string,
    flip180: boolean
  ): void {
    this.clearActiveModel();

    const model = gltf.scene;
    model.updateMatrixWorld(true);

    // Measure raw bounds and normalize upright to ~1.78m grounded at y = 0
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const targetHeight = 1.78;
    const heightSpan = Number.isFinite(rawSize.y) && rawSize.y > 0.02 ? rawSize.y : 1.78;
    const normScale = THREE.MathUtils.clamp(targetHeight / heightSpan, 0.01, 100);
    model.scale.multiplyScalar(normScale);
    model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y -= scaledBox.min.y;

    model.traverse((obj) => {
      // Skinned meshes can animate bones outside bind bounds — never frustum cull
      obj.frustumCulled = false;

      if ((obj as THREE.Bone).isBone || obj.type === 'Bone') {
        const lowerName = obj.name.toLowerCase();
        if (!this.spineBone && /spine1|spine2|upperchest|chest|^mixamorigspine$|spine$/.test(lowerName)) {
          this.spineBone = obj;
        }
        if (!this.rightShoulderBone && /(right|r_).*shoulder|clavicle/.test(lowerName)) {
          this.rightShoulderBone = obj;
        }
        if (!this.rightArmBone && /(right|r_).*(arm|upperarm|uparm)/.test(lowerName) && !/forearm|lower/.test(lowerName)) {
          this.rightArmBone = obj;
        }
        if (!this.rightHandBone && /(right|r_).*hand/.test(lowerName)) {
          this.rightHandBone = obj;
        }
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = this.castShadow;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const std = m as THREE.MeshStandardMaterial;
            std.envMapIntensity = Math.max(std.envMapIntensity ?? 1, 0.9);
            std.needsUpdate = true;
          }
        }
      }
    });

    this.orientPivot.rotation.set(0, flip180 ? Math.PI : 0, 0);
    this.orientPivot.position.set(0, 0, 0);
    this.orientPivot.add(model);
    this.activeModel = model;

    // Wire AnimationMixer + smooth clip matching for Idle / Walk / Run / Shoot
    const clips = gltf.animations ?? [];
    this.mixer = new THREE.AnimationMixer(model);

    const idleClip =
      matchClip(clips, [/^idle$/i, /idle|stand|breath|wait/i], /tpose|t-pose/i) ??
      clips.find((c) => !/tpose|t-pose/i.test(c.name)) ??
      clips[0] ??
      null;
    const walkClip = matchClip(clips, [/^walk$/i, /walk|jog/i]);
    const runClip = matchClip(clips, [/^run$/i, /run|sprint|fast/i]) ?? walkClip;
    const shootClip = matchClip(clips, [/^shoot$/i, /shoot|fire|attack|rifle|aim|combat/i]);

    if (idleClip) {
      this.actions.idle = this.mixer.clipAction(idleClip);
    }
    if (walkClip) {
      this.actions.walk = this.mixer.clipAction(walkClip);
    }
    if (runClip) {
      this.actions.run = this.mixer.clipAction(runClip);
    }
    if (shootClip) {
      this.actions.shoot = this.mixer.clipAction(shootClip);
    }

    const startRole: ClipRole = this.actions.idle
      ? 'idle'
      : this.actions.run
      ? 'run'
      : this.actions.walk
      ? 'walk'
      : 'idle';
    const startAction = this.actions[startRole];
    if (startAction) {
      startAction.reset();
      startAction.enabled = true;
      startAction.setEffectiveWeight(1);
      startAction.play();
      this.currentAction = startAction;
      this.currentRole = startRole;
    }

    this.root.visible = true;
    this.state = {
      enabled: true,
      sourceType,
      sourceLabel,
      status: 'ready',
      clipNames: clips.map((c) => c.name || 'Unnamed'),
      flip180,
      errorMessage: undefined,
    };
    this.emitState();
  }

  private transitionToRole(nextRole: ClipRole, timeScale = 1): void {
    const nextAction = this.actions[nextRole];
    if (!nextAction) return;
    nextAction.setEffectiveTimeScale(timeScale);
    if (this.currentAction === nextAction && this.currentRole === nextRole) {
      return;
    }
    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    if (this.currentAction && this.currentAction !== nextAction) {
      this.currentAction.crossFadeTo(nextAction, 0.18, true);
    } else {
      nextAction.fadeIn(0.16);
    }
    this.currentAction = nextAction;
    this.currentRole = nextRole;
  }

  public update(dt: number, u: GlbUpdateState): void {
    if (!this.state.enabled || !this.activeModel) {
      this.root.visible = false;
      return;
    }

    if (u.isShooting) {
      this.shootHoldSec = 0.24;
    } else {
      this.shootHoldSec = Math.max(0, this.shootHoldSec - dt);
    }
    const shootingActive = this.shootHoldSec > 0;
    this.shootBlend = THREE.MathUtils.damp(
      this.shootBlend,
      shootingActive ? 1 : 0,
      shootingActive ? 22 : 9,
      dt
    );

    const speed = Math.min(1, Math.max(0, u.speedNorm));
    let desiredRole: ClipRole = 'idle';
    let targetScale = 1;

    if (shootingActive && this.actions.shoot) {
      desiredRole = 'shoot';
      targetScale = 1.05;
    } else if (speed > 0.45 && this.actions.run) {
      desiredRole = 'run';
      targetScale = 0.78 + speed * 0.45;
    } else if (speed > 0.06 && (this.actions.walk || this.actions.run)) {
      if (this.actions.walk && speed <= 0.62) {
        desiredRole = 'walk';
        targetScale = 0.85 + speed * 0.6;
      } else {
        desiredRole = 'run';
        targetScale = 0.7 + speed * 0.52;
      }
    } else if (this.actions.idle) {
      desiredRole = 'idle';
      targetScale = u.lobbyStance ? 0.92 : 1.0;
    }

    this.transitionToRole(desiredRole, targetScale);
    if (this.mixer) {
      this.mixer.update(dt);
    }

    // Smooth posture & peek lean orientation on inner pivot
    const baseYaw = this.state.flip180 ? Math.PI : 0;
    if (u.knocked || u.posture === 'prone') {
      this.orientPivot.rotation.set(Math.PI * 0.46, baseYaw, u.peekLean * 0.08);
      this.orientPivot.position.set(0, 0.26, -0.35);
      this.orientPivot.scale.set(1, 1, 1);
    } else if (u.freefalling) {
      this.orientPivot.rotation.set(Math.PI * 0.42, baseYaw, u.peekLean * 0.14);
      this.orientPivot.position.set(0, 0.65, -0.25);
      this.orientPivot.scale.set(1, 1, 1);
    } else if (u.parachuting) {
      this.orientPivot.rotation.set(0.08, baseYaw, u.peekLean * 0.12);
      this.orientPivot.position.set(0, 0.06, 0);
      this.orientPivot.scale.set(1, 1, 1);
    } else if (u.posture === 'crouch') {
      this.orientPivot.rotation.set(0.12, baseYaw, u.peekLean * 0.2);
      this.orientPivot.position.set(-u.peekLean * 0.04, -0.14, 0);
      this.orientPivot.scale.set(1, 0.78, 1);
    } else if (u.activeEmote) {
      const et = u.emotePhaseSec ?? 0;
      if (u.activeEmote === 'victory_dance') {
        this.orientPivot.rotation.set(0, baseYaw + Math.sin(et * 4.25) * 0.25, Math.sin(et * 8.5) * 0.08);
        this.orientPivot.position.set(0, Math.abs(Math.cos(et * 8.5)) * 0.14, 0);
      } else if (u.activeEmote === 'pushups') {
        const pump = (Math.sin(et * 5.5) + 1) * 0.5;
        this.orientPivot.rotation.set(Math.PI * 0.42, baseYaw, 0);
        this.orientPivot.position.set(0, 0.3 + pump * 0.14, -0.24);
      } else if (u.activeEmote === 'salute' || u.activeEmote === 'wave') {
        this.orientPivot.rotation.set(0, baseYaw, Math.sin(et * 6) * 0.04);
        this.orientPivot.position.set(0, 0, 0);
      } else {
        this.orientPivot.rotation.set(0, baseYaw, Math.sin(et * 5) * 0.05);
        this.orientPivot.position.set(0, Math.abs(Math.sin(et * 7)) * 0.04, 0);
      }
      this.orientPivot.scale.set(1, 1, 1);
    } else {
      this.orientPivot.rotation.set(0, baseYaw, u.peekLean * 0.22);
      this.orientPivot.position.set(-u.peekLean * 0.05, 0, 0);
      this.orientPivot.scale.set(1, 1, 1);
    }

    if (u.activeEmote && (this.rightArmBone || this.spineBone)) {
      const et = u.emotePhaseSec ?? 0;
      if (u.activeEmote === 'salute') {
        this.rightArmBone?.rotateX(-1.15);
        this.rightArmBone?.rotateZ(-0.35);
      } else if (u.activeEmote === 'wave') {
        this.rightArmBone?.rotateX(-2.1);
        this.rightArmBone?.rotateZ(0.28 + Math.sin(et * 10.5) * 0.32);
      } else if (u.activeEmote === 'victory_dance') {
        this.spineBone?.rotateY(Math.sin(et * 8.5) * 0.22);
        this.rightArmBone?.rotateX(-1.85 + Math.sin(et * 8.5) * 0.4);
      } else if (u.activeEmote === 'flex') {
        this.spineBone?.rotateX(-0.14);
        this.rightArmBone?.rotateZ(1.05);
      }
    }

    // Layer additive shoulder/recoil motion after AnimationMixer update when firing
    if (this.shootBlend > 0.01) {
      const kickPulse = shootingActive
        ? Math.sin(u.timeSec * 44) * 0.08 + 0.12
        : 0;
      const recoilAngle = (this.shootBlend * 0.16 + kickPulse) * (this.actions.shoot ? 0.35 : 1.0);
      if (this.spineBone) {
        this.spineBone.rotateX(-recoilAngle * 0.45);
      }
      if (this.rightShoulderBone) {
        this.rightShoulderBone.rotateX(-recoilAngle * 0.65);
      }
      if (this.rightArmBone) {
        this.rightArmBone.rotateX(-recoilAngle * 0.95);
      }
    }

    // Update shoulder/hand-height muzzle anchor in local +Z space
    const anchorY =
      u.posture === 'prone' || u.knocked
        ? 0.42
        : u.posture === 'crouch'
        ? 0.95
        : 1.32;
    this.muzzleAnchor.position.set(0.16 - u.peekLean * 0.15, anchorY, 0.68);
  }

  public getMuzzleWorldPosition(target: THREE.Vector3): boolean {
    if (!this.hasActiveModel()) return false;
    this.root.updateMatrixWorld(true);
    if (this.rightHandBone) {
      this.rightHandBone.getWorldPosition(target);
      _tmpQuat.setFromRotationMatrix(this.root.matrixWorld);
      _tmpVec.set(0, 0.04, 0.36).applyQuaternion(_tmpQuat);
      target.add(_tmpVec);
      return true;
    }
    this.muzzleAnchor.getWorldPosition(target);
    return true;
  }

  public dispose(): void {
    this.loadSeq += 1;
    this.clearActiveModel();
  }
}
