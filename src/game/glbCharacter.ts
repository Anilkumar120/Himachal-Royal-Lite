import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  ALL_SKIN_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_SKINS,
  PET_CATALOG,
  WEAPON_SPECS,
  XSUIT_CATALOG,
  normalizeEquippedSkins,
  type CreatureId,
  type EmoteId,
  type EquippedAttachments,
  type EquippedSkins,
  type PetId,
  type PetVariantId,
  type PlayerPosture,
  type WeaponId,
} from '../shared/types.ts';
import {
  createTacticalGearBundle,
  createWeaponVisualBundle,
  getContactShadowTexture,
  type TacticalGearBundle,
  type WeaponVisualBundle,
} from './characters.ts';
import { loadFaceCanvasTexture, type ProceduralTextureSet } from './textures.ts';

export type GlbCharacterArchetype = 'soldier' | 'michelle' | 'xbot';
export type GlbPetArchetype = 'fox' | 'parrot' | 'flamingo' | 'stork' | 'robot' | 'horse';

export const LOCAL_GLB_PATHS = {
  soldier: '/assets/models/Soldier.glb',
  michelle: '/assets/models/Michelle.glb',
  xbot: '/assets/models/Xbot.glb',
  robot: '/assets/models/RobotExpressive.glb',
  fox: '/assets/models/Fox.glb',
  parrot: '/assets/models/Parrot.glb',
  flamingo: '/assets/models/Flamingo.glb',
  stork: '/assets/models/Stork.glb',
  horse: '/assets/models/Horse.glb',
} as const;

export const DEFAULT_SAMPLE_SOLDIER_GLB_URL = LOCAL_GLB_PATHS.soldier;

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
  dead?: boolean;
  deathProgress?: number;
  airborne?: boolean;
  landingImpact?: number;
  landingFlip?: number;
  diveFactor?: number;
  steerBank?: number;
  activeEmote?: EmoteId | null;
  emotePhaseSec?: number;
  recoilZ?: number;
  recoilPitch?: number;
  drawDrop?: number;
  drawTilt?: number;
}

export interface GlbLoadoutConfig {
  creatureId: CreatureId;
  skinId: string;
  equippedSkins?: Partial<EquippedSkins>;
  xSuitLevel?: number;
  faceDataUrl?: string;
  weaponId: WeaponId;
  unarmed?: boolean;
  attachments?: Partial<EquippedAttachments>;
  vestLevel?: number;
  helmetLevel?: number;
  bagLevel?: number;
}

type ClipRole = 'idle' | 'walk' | 'run' | 'shoot' | 'dance' | 'sad' | 'agree';

// Reusable scratch math objects (zero per-frame allocations)
const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpDirA = new THREE.Vector3();
const _tmpDirB = new THREE.Vector3();
const _tmpAxisZ = new THREE.Vector3(0, 0, 1);
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new THREE.Quaternion();
const _tmpQuat2 = new THREE.Quaternion();
const _tmpQuat3 = new THREE.Quaternion();
const _tmpQuat4 = new THREE.Quaternion();
const _rootWorldQuat = new THREE.Quaternion();
const _parentWorldQuat = new THREE.Quaternion();
const _handRightRoot = new THREE.Vector3();
const _handLeftRoot = new THREE.Vector3();
const _weaponTargetPos = new THREE.Vector3();
const _aimDirRoot = new THREE.Vector3();
const _cTmp = new THREE.Color();
const _WHITE_COLOR = new THREE.Color(0xffffff);

interface CachedTemplate {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  flip180: boolean;
}

interface RetargetedClipSet {
  idle?: THREE.AnimationClip;
  walk?: THREE.AnimationClip;
  run?: THREE.AnimationClip;
  shoot?: THREE.AnimationClip;
  dance?: THREE.AnimationClip;
  sad?: THREE.AnimationClip;
  agree?: THREE.AnimationClip;
}

let sharedLoader: GLTFLoader | null = null;
const cachedTemplates: Partial<Record<GlbCharacterArchetype | GlbPetArchetype, CachedTemplate>> = {};
const retargetedClipCache = new Map<string, RetargetedClipSet>();
let preloadPromise: Promise<void> | null = null;
const preloadListeners = new Set<() => void>();

export function onGlbTemplatesReady(cb: () => void): () => void {
  preloadListeners.add(cb);
  if (hasCachedSampleGltfTemplate()) {
    cb();
  }
  return () => {
    preloadListeners.delete(cb);
  };
}

export function hasCachedSampleGltfTemplate(): boolean {
  return Boolean(cachedTemplates.soldier);
}

export function getPetGlbArchetype(petId: PetId): GlbPetArchetype {
  switch (petId) {
    case 'parrot':
      return 'parrot';
    case 'flamingo':
      return 'flamingo';
    case 'stork':
      return 'stork';
    case 'cyber_mech':
      return 'robot';
    case 'himalayan_pony':
      return 'horse';
    case 'snow_leopard':
    default:
      return 'fox';
  }
}

export function hasCachedPetGlbTemplate(petId: PetId): boolean {
  if (petId === 'none' || petId === 'snow_leopard') return false;
  return Boolean(cachedTemplates[getPetGlbArchetype(petId)]);
}

export function getCreatureGlbArchetype(creatureId: CreatureId): GlbCharacterArchetype {
  const spec = CREATURE_CATALOG.find((c) => c.id === creatureId);
  if (!spec) return 'soldier';
  if (spec.isFemale || spec.gender === 'woman' || spec.gender === 'girl') {
    return 'michelle';
  }
  if (
    creatureId === 'yeti' ||
    creatureId === 'man_white_tactical' ||
    creatureId === 'kullu_shera' ||
    creatureId === 'man_charcoal_suit' ||
    creatureId === 'alpine_wolf' ||
    spec.gender === 'boy'
  ) {
    return 'xbot';
  }
  return 'soldier';
}

function mapGltfMinFilter(code?: number): THREE.MinificationTextureFilter {
  switch (code) {
    case 9728:
      return THREE.NearestFilter;
    case 9729:
      return THREE.LinearFilter;
    case 9984:
      return THREE.NearestMipmapNearestFilter;
    case 9985:
      return THREE.LinearMipmapNearestFilter;
    case 9986:
      return THREE.NearestMipmapLinearFilter;
    case 9987:
    default:
      return THREE.LinearMipmapLinearFilter;
  }
}

function mapGltfWrap(code?: number): THREE.Wrapping {
  switch (code) {
    case 33071:
      return THREE.ClampToEdgeWrapping;
    case 33648:
      return THREE.MirroredRepeatWrapping;
    case 10497:
    default:
      return THREE.RepeatWrapping;
  }
}

function decodeBlobViaDataUrl(blob: Blob): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty data URL'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        resolve(tex);
      };
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

async function decodeEmbeddedBufferTexture(
  bufferView: ArrayBuffer,
  mimeType: string
): Promise<THREE.Texture> {
  const blob = new Blob([bufferView], { type: mimeType || 'image/png' });
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      });
      const tex = new THREE.Texture(bitmap);
      tex.needsUpdate = true;
      return tex;
    } catch {
      // Fallback to Data URL + HTMLImageElement below
    }
  }
  try {
    return await decodeBlobViaDataUrl(blob);
  } catch {
    const fallback = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    fallback.needsUpdate = true;
    return fallback;
  }
}

function getSharedGltfLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const loader = new GLTFLoader();
  loader.register((parser) => {
    const sourceCache = new Map<number, Promise<THREE.Texture>>();
    const textureCache = new Map<string, Promise<THREE.Texture>>();
    return {
      name: 'INLINE_BUFFER_TEXTURE_LOADER',
      loadTexture(textureIndex: number): Promise<THREE.Texture> | null {
        const json = parser.json;
        const textureDef = json?.textures?.[textureIndex];
        if (!textureDef) return null;
        if (textureDef.extensions?.KHR_texture_basisu) return null;
        const sourceIndex: number | undefined =
          textureDef.extensions?.EXT_texture_webp?.source ??
          textureDef.extensions?.EXT_texture_avif?.source ??
          textureDef.source;
        if (sourceIndex === undefined) return null;
        const sourceDef = json?.images?.[sourceIndex];
        if (!sourceDef || sourceDef.bufferView === undefined) return null;

        const samplerIndex = textureDef.sampler ?? 'default';
        const texKey = `${sourceIndex}:${samplerIndex}`;
        const existingTex = textureCache.get(texKey);
        if (existingTex) return existingTex;

        let sourcePromise = sourceCache.get(sourceIndex);
        if (!sourcePromise) {
          sourcePromise = (parser.getDependency('bufferView', sourceDef.bufferView) as Promise<ArrayBuffer>).then(
            (buf) => decodeEmbeddedBufferTexture(buf, sourceDef.mimeType || 'image/png')
          );
          sourceCache.set(sourceIndex, sourcePromise);
        }

        const promise = sourcePromise.then((baseTexture) => {
          const texture = baseTexture.clone();
          texture.image = baseTexture.image;
          texture.flipY = false;
          texture.needsUpdate = true;
          texture.name = textureDef.name || sourceDef.name || '';
          const samplers = json?.samplers ?? [];
          const sampler = typeof textureDef.sampler === 'number' ? samplers[textureDef.sampler] ?? {} : {};
          texture.magFilter = sampler.magFilter === 9728 ? THREE.NearestFilter : THREE.LinearFilter;
          texture.minFilter = mapGltfMinFilter(sampler.minFilter);
          texture.wrapS = mapGltfWrap(sampler.wrapS);
          texture.wrapT = mapGltfWrap(sampler.wrapT);
          texture.generateMipmaps =
            texture.minFilter !== THREE.NearestFilter &&
            texture.minFilter !== THREE.LinearFilter;
          texture.userData.mimeType = sourceDef.mimeType || 'image/png';
          parser.associations.set(texture, { textures: textureIndex });
          return texture;
        });

        textureCache.set(texKey, promise);
        return promise;
      },
    };
  });
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    loader.setDRACOLoader(draco);
  } catch {
    // Draco optional if CDN blocked or offline; built-in models are uncompressed GLB
  }
  sharedLoader = loader;
  return loader;
}

function detectModelNeedsFlip180(model: THREE.Object3D): boolean {
  model.updateMatrixWorld(true);
  const bones = collectSkeletonBones(model);
  if (bones.leftArm && bones.rightArm) {
    bones.leftArm.getWorldPosition(_tmpVec);
    bones.rightArm.getWorldPosition(_tmpVec2);
    return _tmpVec2.x > _tmpVec.x;
  }
  return false;
}

async function fetchTemplateFromPath(
  path: string,
  expectedArchetype?: GlbCharacterArchetype | GlbPetArchetype
): Promise<CachedTemplate | null> {
  try {
    const resp = await fetch(path);
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    const gltf = await getSharedGltfLoader().parseAsync(buf, '');
    const flip180 =
      expectedArchetype === 'soldier'
        ? true
        : expectedArchetype === 'michelle' ||
          expectedArchetype === 'xbot' ||
          expectedArchetype === 'robot'
        ? false
        : detectModelNeedsFlip180(gltf.scene);
    return {
      scene: gltf.scene,
      animations: gltf.animations ?? [],
      flip180,
    };
  } catch {
    return null;
  }
}

function notifyTemplateListeners(): void {
  for (const cb of preloadListeners) {
    try {
      cb();
    } catch {
      // ignore listener error
    }
  }
}

export function preloadAllGlbTemplates(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  preloadPromise = (async () => {
    const entries: Array<[GlbCharacterArchetype | GlbPetArchetype, string]> = [
      ['soldier', LOCAL_GLB_PATHS.soldier],
      ['michelle', LOCAL_GLB_PATHS.michelle],
      ['xbot', LOCAL_GLB_PATHS.xbot],
      ['fox', LOCAL_GLB_PATHS.fox],
      ['parrot', LOCAL_GLB_PATHS.parrot],
      ['flamingo', LOCAL_GLB_PATHS.flamingo],
      ['stork', LOCAL_GLB_PATHS.stork],
      ['robot', LOCAL_GLB_PATHS.robot],
      ['horse', LOCAL_GLB_PATHS.horse],
    ];
    await Promise.all(
      entries.map(async ([key, url]) => {
        if (!cachedTemplates[key]) {
          const tpl = await fetchTemplateFromPath(url, key);
          if (tpl) {
            cachedTemplates[key] = tpl;
            retargetedClipCache.clear();
            notifyTemplateListeners();
          }
        }
      })
    );
  })();
  return preloadPromise;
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

function normalizeBoneKey(name: string): string {
  return name.toLowerCase().replace(/^mixamorig[:_]?/, '');
}

interface BindPoseEntry {
  actualName: string;
  worldQuat: THREE.Quaternion;
  parentWorldQuat: THREE.Quaternion;
}

function buildBindPoseLookup(
  scene: THREE.Object3D,
  flip180: boolean
): Map<string, BindPoseEntry> {
  const clone = SkeletonUtils.clone(scene);
  const pivot = new THREE.Group();
  pivot.rotation.set(0, flip180 ? Math.PI : 0, 0);
  pivot.add(clone);
  pivot.updateMatrixWorld(true);

  const map = new Map<string, BindPoseEntry>();
  clone.traverse((obj) => {
    if (!obj.name) return;
    const key = normalizeBoneKey(obj.name);
    if (map.has(key)) return;
    const worldQuat = new THREE.Quaternion();
    const parentWorldQuat = new THREE.Quaternion();
    obj.getWorldQuaternion(worldQuat);
    if (obj.parent) obj.parent.getWorldQuaternion(parentWorldQuat);
    map.set(key, {
      actualName: obj.name,
      worldQuat,
      parentWorldQuat,
    });
  });
  return map;
}

/**
 * Retargets any Mixamo / humanoid clip from sourceTemplate to targetTemplate so bone orientations
 * match in character-facing (+Z) world space regardless of Blender/Mixamo root rotations (-90 X vs +90 X vs 0).
 * Drops incompatible `.position`/`.scale` bone tracks so Hips never teleport across different rest scales.
 */
function retargetClipForTemplate(
  sourceClip: THREE.AnimationClip,
  sourceTpl: CachedTemplate,
  targetTpl: CachedTemplate
): THREE.AnimationClip {
  const srcMap = buildBindPoseLookup(sourceTpl.scene, sourceTpl.flip180);
  const tgtMap = buildBindPoseLookup(targetTpl.scene, targetTpl.flip180);
  const outTracks: THREE.KeyframeTrack[] = [];

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const rawBoneName = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);
    if (prop !== 'quaternion') {
      // Skip Hips translation/scale tracks across skeletons with differing cm/meter root transforms
      continue;
    }

    const key = normalizeBoneKey(rawBoneName);
    const srcBind = srcMap.get(key);
    const tgtBind = tgtMap.get(key);
    if (!srcBind || !tgtBind) continue;

    // Formula: q_t(t) = inv(P_t) * P_s * q_s(t) * inv(W_s) * W_t
    const preQ = tgtBind.parentWorldQuat.clone().invert().multiply(srcBind.parentWorldQuat);
    const postQ = srcBind.worldQuat.clone().invert().multiply(tgtBind.worldQuat);

    const vals = track.values;
    const newVals = new Float32Array(vals.length);
    const q = new THREE.Quaternion();
    for (let i = 0; i < vals.length; i += 4) {
      q.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
      q.premultiply(preQ).multiply(postQ).normalize();
      newVals[i] = q.x;
      newVals[i + 1] = q.y;
      newVals[i + 2] = q.z;
      newVals[i + 3] = q.w;
    }

    outTracks.push(
      new THREE.QuaternionKeyframeTrack(
        `${tgtBind.actualName}.quaternion`,
        track.times,
        newVals
      )
    );
  }

  return new THREE.AnimationClip(
    `${sourceClip.name}_retarget`,
    sourceClip.duration,
    outTracks
  );
}

function buildClipsForArchetype(
  targetArchetype: GlbCharacterArchetype | null,
  ownClips: THREE.AnimationClip[]
): RetargetedClipSet {
  const cacheKey = targetArchetype ?? '';
  if (targetArchetype && retargetedClipCache.has(cacheKey)) {
    return retargetedClipCache.get(cacheKey)!;
  }

  const targetTpl = targetArchetype ? cachedTemplates[targetArchetype] : undefined;
  const soldierTpl = cachedTemplates.soldier;
  const michelleTpl = cachedTemplates.michelle;
  const xbotTpl = cachedTemplates.xbot;

  const resolveClip = (
    ownPatterns: RegExp[],
    ownExclude: RegExp | undefined,
    donors: Array<{ tpl: CachedTemplate | undefined; patterns: RegExp[]; exclude?: RegExp }>
  ): THREE.AnimationClip | undefined => {
    const own = matchClip(ownClips, ownPatterns, ownExclude);
    if (own) return own;
    if (!targetTpl) return undefined;
    for (const d of donors) {
      if (!d.tpl) continue;
      const found = matchClip(d.tpl.animations ?? [], d.patterns, d.exclude);
      if (found) {
        return retargetClipForTemplate(found, d.tpl, targetTpl);
      }
    }
    return undefined;
  };

  const idle =
    resolveClip([/^idle$/i, /idle|stand|breath|wait/i], /tpose|t-pose/i, [
      { tpl: soldierTpl, patterns: [/^idle$/i], exclude: /tpose|t-pose/i },
      { tpl: xbotTpl, patterns: [/^idle$/i], exclude: /tpose|t-pose/i },
    ]) ?? ownClips.find((c) => !/tpose|t-pose/i.test(c.name));

  const walk = resolveClip([/^walk$/i, /walk|jog/i], undefined, [
    { tpl: xbotTpl, patterns: [/^walk$/i] },
    { tpl: soldierTpl, patterns: [/^walk$/i] },
  ]);

  const run =
    resolveClip([/^run$/i, /run|sprint|fast/i], undefined, [
      { tpl: soldierTpl, patterns: [/^run$/i] },
      { tpl: xbotTpl, patterns: [/^run$/i] },
    ]) ?? walk;

  const shoot =
    matchClip(ownClips, [/^shoot$/i, /shoot|fire|attack|rifle|aim|combat/i]) ?? undefined;

  const dance = resolveClip([/dance|samba/i], undefined, [
    { tpl: michelleTpl, patterns: [/samba|dance/i] },
  ]);

  const sad = resolveClip([/sad/i], undefined, [{ tpl: xbotTpl, patterns: [/sad/i] }]);
  const agree = resolveClip([/agree/i], undefined, [{ tpl: xbotTpl, patterns: [/agree/i] }]);

  const result: RetargetedClipSet = { idle, walk, run, shoot, dance, sad, agree };
  if (targetArchetype && targetTpl) {
    retargetedClipCache.set(cacheKey, result);
  }
  return result;
}

interface SkeletonBoneRefs {
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  spine2: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftShoulder: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  rightShoulder: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
  rightHand: THREE.Object3D | null;
  leftUpLeg: THREE.Object3D | null;
  leftLeg: THREE.Object3D | null;
  leftFoot: THREE.Object3D | null;
  rightUpLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  rightFoot: THREE.Object3D | null;
}

function collectSkeletonBones(model: THREE.Object3D): SkeletonBoneRefs {
  const refs: SkeletonBoneRefs = {
    hips: null,
    spine: null,
    spine2: null,
    head: null,
    leftShoulder: null,
    leftArm: null,
    leftForeArm: null,
    leftHand: null,
    rightShoulder: null,
    rightArm: null,
    rightForeArm: null,
    rightHand: null,
    leftUpLeg: null,
    leftLeg: null,
    leftFoot: null,
    rightUpLeg: null,
    rightLeg: null,
    rightFoot: null,
  };

  model.traverse((obj) => {
    if (!((obj as THREE.Bone).isBone || obj.type === 'Bone')) return;
    const raw = obj.name.toLowerCase();
    const n = raw.replace(/^mixamorig[:_]?/, '');
    if (!refs.hips && (n === 'hips' || n === 'pelvis')) refs.hips = obj;
    else if (!refs.spine && (n === 'spine' || n === 'chest' || n === 'torso')) refs.spine = obj;
    else if (!refs.spine2 && (n === 'spine2' || n === 'spine1')) refs.spine2 = obj;
    else if (!refs.head && n === 'head') refs.head = obj;
    else if (!refs.leftShoulder && n === 'leftshoulder') refs.leftShoulder = obj;
    else if (!refs.leftArm && (n === 'leftarm' || n === 'upperarm.l')) refs.leftArm = obj;
    else if (!refs.leftForeArm && (n === 'leftforearm' || n === 'lowerarm.l')) refs.leftForeArm = obj;
    else if (!refs.leftHand && (n === 'lefthand' || n === 'hand.l')) refs.leftHand = obj;
    else if (!refs.rightShoulder && n === 'rightshoulder') refs.rightShoulder = obj;
    else if (!refs.rightArm && (n === 'rightarm' || n === 'upperarm.r')) refs.rightArm = obj;
    else if (!refs.rightForeArm && (n === 'rightforearm' || n === 'lowerarm.r')) refs.rightForeArm = obj;
    else if (!refs.rightHand && (n === 'righthand' || n === 'hand.r')) refs.rightHand = obj;
    else if (!refs.leftUpLeg && (n === 'leftupleg' || n === 'upperleg.l')) refs.leftUpLeg = obj;
    else if (!refs.leftLeg && (n === 'leftleg' || n === 'lowerleg.l' || n === 'shin.l')) refs.leftLeg = obj;
    else if (!refs.leftFoot && (n === 'leftfoot' || n === 'foot.l')) refs.leftFoot = obj;
    else if (!refs.rightUpLeg && (n === 'rightupleg' || n === 'upperleg.r')) refs.rightUpLeg = obj;
    else if (!refs.rightLeg && (n === 'rightleg' || n === 'lowerleg.r' || n === 'shin.r')) refs.rightLeg = obj;
    else if (!refs.rightFoot && (n === 'rightfoot' || n === 'foot.r')) refs.rightFoot = obj;
  });

  if (!refs.spine && refs.spine2) refs.spine = refs.spine2;

  // Fallback loose match for arbitrary user-uploaded GLBs
  if (!refs.rightHand || !refs.rightArm) {
    model.traverse((obj) => {
      if (!((obj as THREE.Bone).isBone || obj.type === 'Bone')) return;
      const l = obj.name.toLowerCase();
      if (/thumb|index|middle|ring|pinky|toe|end/.test(l)) return;
      if (!refs.spine && /spine|chest/.test(l)) refs.spine = obj;
      if (!refs.head && /head/.test(l)) refs.head = obj;
      if (!refs.rightArm && /(right|r_).*(arm|upperarm)/.test(l) && !/forearm|lower/.test(l)) refs.rightArm = obj;
      if (!refs.rightForeArm && /(right|r_).*(forearm|lowerarm)/.test(l)) refs.rightForeArm = obj;
      if (!refs.rightHand && /(right|r_).*hand/.test(l)) refs.rightHand = obj;
      if (!refs.leftArm && /(left|l_).*(arm|upperarm)/.test(l) && !/forearm|lower/.test(l)) refs.leftArm = obj;
      if (!refs.leftForeArm && /(left|l_).*(forearm|lowerarm)/.test(l)) refs.leftForeArm = obj;
      if (!refs.leftHand && /(left|l_).*hand/.test(l)) refs.leftHand = obj;
    });
  }
  return refs;
}

function cloneAndStyleMaterials(
  model: THREE.Object3D,
  archetype: GlbCharacterArchetype,
  creatureId: CreatureId,
  equippedSkins?: Partial<EquippedSkins>
): void {
  const spec = CREATURE_CATALOG.find((c) => c.id === creatureId) ?? CREATURE_CATALOG[0];
  const eq = normalizeEquippedSkins(equippedSkins);
  const xSuitSpec =
    eq.xsuit && eq.xsuit !== 'xsuit_none'
      ? XSUIT_CATALOG.find((x) => x.id === eq.xsuit)
      : undefined;
  const outfitSkin = ALL_SKIN_CATALOG.find((s) => s.id === eq.outfit);
  const pantsSkin = ALL_SKIN_CATALOG.find((s) => s.id === eq.pants);
  const hasCustomOutfit = eq.outfit !== DEFAULT_EQUIPPED_SKINS.outfit && Boolean(outfitSkin);

  const primaryHex = xSuitSpec
    ? xSuitSpec.primaryHex
    : hasCustomOutfit
    ? outfitSkin!.primaryHex
    : spec.primaryHex;
  const accentHex = xSuitSpec
    ? xSuitSpec.accentHex
    : hasCustomOutfit
    ? outfitSkin!.accentHex
    : spec.accentHex;
  const secondaryHex = xSuitSpec
    ? xSuitSpec.secondaryHex
    : eq.pants !== DEFAULT_EQUIPPED_SKINS.pants && pantsSkin
    ? pantsSkin.primaryHex
    : spec.secondaryHex;

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const origMat = mesh.material;
    if (!origMat) return;
    const mats = Array.isArray(origMat) ? origMat.map((m) => m.clone()) : [origMat.clone()];

    for (const m of mats) {
      if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
      const std = m as THREE.MeshStandardMaterial;
      std.transparent = false;
      std.opacity = 1;
      std.side = THREE.DoubleSide;
      std.envMapIntensity = xSuitSpec ? 1.45 : Math.max(std.envMapIntensity ?? 1, 1.05);
      const meshName = `${mesh.name} ${std.name}`.toLowerCase();

      if (archetype === 'xbot') {
        if (meshName.includes('joint')) {
          std.color.setHex(accentHex);
          std.emissive.setHex(accentHex);
          std.emissiveIntensity = xSuitSpec ? 0.55 : 0.24;
          std.roughness = 0.24;
          std.metalness = 0.78;
        } else {
          std.color.setHex(primaryHex);
          std.emissive.setHex(xSuitSpec ? xSuitSpec.auraHex : secondaryHex);
          std.emissiveIntensity = xSuitSpec ? 0.16 : 0.0;
          std.roughness = xSuitSpec ? 0.24 : 0.36;
          std.metalness = xSuitSpec ? 0.82 : 0.58;
        }
      } else if (archetype === 'soldier') {
        if (meshName.includes('visor')) {
          std.color.setHex(0x0b1220);
          std.emissive.setHex(accentHex);
          std.emissiveIntensity = xSuitSpec ? 0.22 : 0.08;
          std.transparent = true;
          std.opacity = 0.26;
          std.depthWrite = false;
          std.roughness = 0.08;
          std.metalness = 0.72;
        } else {
          _cTmp.setHex(primaryHex).lerp(_WHITE_COLOR, xSuitSpec ? 0.1 : 0.06);
          std.color.copy(_cTmp);
          std.emissive.setHex(xSuitSpec ? xSuitSpec.auraHex : 0x000000);
          std.emissiveIntensity = xSuitSpec ? 0.14 : 0;
          std.roughness = xSuitSpec ? 0.28 : 0.64;
          std.metalness = xSuitSpec ? 0.74 : 0.22;
        }
      } else if (archetype === 'michelle') {
        if (!meshName.includes('skin') && !meshName.includes('face')) {
          _cTmp.setHex(primaryHex).lerp(_WHITE_COLOR, xSuitSpec ? 0.2 : 0.14);
          std.color.copy(_cTmp);
          std.emissive.setHex(xSuitSpec ? xSuitSpec.auraHex : 0x000000);
          std.emissiveIntensity = xSuitSpec ? 0.12 : 0;
          std.roughness = xSuitSpec ? 0.28 : 0.68;
          std.metalness = xSuitSpec ? 0.56 : 0.08;
        } else {
          std.color.setHex(spec.skinToneHex);
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0;
          std.roughness = 0.56;
          std.metalness = 0.02;
        }
      }
      std.needsUpdate = true;
    }

    mesh.material = Array.isArray(origMat) ? mats : mats[0];
  });
}

interface GlbCosmeticRig {
  headMount: THREE.Group;
  spineMount: THREE.Group;
  updateLook: (
    creatureId: CreatureId,
    equippedSkins?: Partial<EquippedSkins>,
    xSuitLevel?: number,
    faceDataUrl?: string,
    archetype?: GlbCharacterArchetype | null
  ) => void;
  animate: (timeSec: number) => void;
  dispose: () => void;
}

function createGlbCosmeticRig(castShadow: boolean): GlbCosmeticRig {
  const headMount = new THREE.Group();
  const spineMount = new THREE.Group();

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.6, metalness: 0.12 });
  const hairTipMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.25 });
  const crownGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.88,
  });
  const topiBandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, metalness: 0.12 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.9 });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.45 });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xd97706,
    emissiveIntensity: 0.18,
    roughness: 0.24,
    metalness: 0.85,
  });
  const wingGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92, metalness: 0.04 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.68, metalness: 0.08, side: THREE.DoubleSide });

  // 1. Hairstyles (Mounted on bones.head)
  const hairGroup = new THREE.Group();
  // Hair cap blends seamlessly with top crown
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.set(0, 0.068, -0.008);

  const ponytailGrp = new THREE.Group();
  const ponyTail1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.22, 6, 10), hairMat);
  ponyTail1.position.set(0, 0.02, -0.155);
  ponyTail1.rotation.x = -0.58;
  const ponyTail2 = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), hairTipMat);
  ponyTail2.position.set(0, -0.12, -0.225);
  ponyTail2.rotation.x = Math.PI - 0.35;
  ponytailGrp.add(ponyTail1, ponyTail2);

  const longHairGrp = new THREE.Group();
  const backSheet = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.125, 0.34, 12, 1, false, Math.PI * 0.65, Math.PI * 0.7), hairMat);
  backSheet.position.set(0, -0.06, -0.03);
  const sideL = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.2, 6, 8), hairTipMat);
  sideL.position.set(-0.095, -0.02, 0.045);
  const sideR = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.2, 6, 8), hairTipMat);
  sideR.position.set(0.095, -0.02, 0.045);
  longHairGrp.add(backSheet, sideL, sideR);

  const bobGrp = new THREE.Group();
  const bobDome = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), hairMat);
  bobDome.position.set(0, 0.055, -0.01);
  const bobWaveL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), hairTipMat);
  bobWaveL.scale.set(0.65, 1.45, 0.85);
  bobWaveL.position.set(-0.105, 0.0, 0.01);
  const bobWaveR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), hairTipMat);
  bobWaveR.scale.set(0.65, 1.45, 0.85);
  bobWaveR.position.set(0.105, 0.0, 0.01);
  bobGrp.add(bobDome, bobWaveL, bobWaveR);

  const quiffMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.11, 6, 8), hairMat);
  quiffMesh.rotation.x = Math.PI * 0.42;
  quiffMesh.position.set(0, 0.135, 0.035);

  hairGroup.add(hairCap, ponytailGrp, longHairGrp, bobGrp, quiffMesh);

  // 2. Signature Crowns & Hats
  const haloCrownGrp = new THREE.Group();
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 28), crownGoldMat);
  haloRing.position.set(0, 0.12, -0.095);
  haloCrownGrp.add(haloRing);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.11, 5), wingGlowMat);
    spike.position.set(Math.cos(a) * 0.255, 0.12 + Math.sin(a) * 0.255, -0.095);
    spike.rotation.z = a - Math.PI / 2;
    haloCrownGrp.add(spike);
  }

  const pahadiCrownGrp = new THREE.Group();
  const topiBase = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.124, 0.09, 16), topiBandMat);
  topiBase.position.set(0, 0.115, 0);
  const topiRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 6, 18), crownGoldMat);
  topiRim.rotation.x = Math.PI / 2;
  topiRim.position.set(0, 0.085, 0);
  const topiCrest = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), crownGoldMat);
  topiCrest.position.set(0, 0.155, 0.115);
  topiCrest.rotation.x = 0.25;
  pahadiCrownGrp.add(topiBase, topiRim, topiCrest);

  const boonieGrp = new THREE.Group();
  const boonieTop = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.085, 14), clothMat);
  boonieTop.position.set(0, 0.11, 0);
  const boonieBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.014, 16), clothMat);
  boonieBrim.position.set(0, 0.075, 0);
  boonieGrp.add(boonieTop, boonieBrim);

  const headbandMesh = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.016, 6, 18), topiBandMat);
  headbandMesh.rotation.x = Math.PI / 2;
  headbandMesh.position.set(0, 0.072, 0.005);

  // 3. Face Gear (Shades, Half-Mask, Beard)
  const shadesGrp = new THREE.Group();
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.032, 0.018), shadesMat);
  lensL.position.set(-0.038, 0.042, 0.108);
  const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.032, 0.018), shadesMat);
  lensR.position.set(0.038, 0.042, 0.108);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.014), crownGoldMat);
  bridge.position.set(0, 0.048, 0.112);
  shadesGrp.add(lensL, lensR, bridge);

  const halfMask = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.11, 6), maskMat);
  halfMask.rotation.x = -Math.PI * 0.42;
  halfMask.position.set(0, -0.025, 0.088);

  // 3B. Sculpted Visible 3D Face Plate (Skin, Eyes, Brows, Nose, Lips + Optional Player Face Photo)
  const faceSkinMat = new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.62, metalness: 0.04 });
  const faceScleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const faceIrisMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.2, metalness: 0.08 });
  const facePupilMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
  const faceHairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.72 });
  const faceLipMat = new THREE.MeshStandardMaterial({ color: 0xb96863, roughness: 0.55 });
  const facePhotoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });

  const faceGroup = new THREE.Group();
  const faceBacking = new THREE.Mesh(new THREE.SphereGeometry(0.086, 14, 12), faceSkinMat);
  faceBacking.scale.set(0.92, 1.08, 0.78);
  faceBacking.position.set(0, 0.02, 0.042);

  const faceFeaturesGrp = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const ex = side * 0.03;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 10, 8), faceScleraMat);
    sclera.scale.set(1.08, 0.68, 0.45);
    sclera.position.set(ex, 0.042, 0.101);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 8), faceIrisMat);
    iris.scale.set(1, 1, 0.45);
    iris.position.set(ex, 0.042, 0.106);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 6, 6), facePupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(ex, 0.042, 0.109);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.0055, 0.008), faceHairMat);
    brow.position.set(ex, 0.056, 0.105);
    brow.rotation.z = side * -0.08;
    faceFeaturesGrp.add(sclera, iris, pupil, brow);
  }
  const faceNose = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.024, 6), faceSkinMat);
  faceNose.rotation.x = Math.PI * 0.38;
  faceNose.position.set(0, 0.018, 0.112);
  const faceMouth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.007, 0.007), faceLipMat);
  faceMouth.position.set(0, -0.01, 0.106);
  faceFeaturesGrp.add(faceNose, faceMouth);

  const facePhotoDisc = new THREE.Mesh(new THREE.CircleGeometry(0.068, 20), facePhotoMat);
  facePhotoDisc.position.set(0, 0.022, 0.11);
  facePhotoDisc.visible = false;

  faceGroup.add(faceBacking, faceFeaturesGrp, facePhotoDisc);
  headMount.add(hairGroup, haloCrownGrp, pahadiCrownGrp, boonieGrp, headbandMesh, shadesGrp, halfMask, faceGroup);

  // 4. Torso Accessories & Mythic X-Suit Wings / Armor (Mounted on bones.spine)
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.044, 8, 16), collarMat);
  furCollar.rotation.x = Math.PI / 2 + 0.15;
  furCollar.position.set(0, 0.255, 0.01);

  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.035, 8, 16), clothMat);
  scarfWrap.rotation.x = Math.PI / 2;
  scarfWrap.position.set(0, 0.245, 0.015);

  const tieGrp = new THREE.Group();
  const tieBody = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.014), shadesMat);
  tieBody.position.set(0, 0.11, 0.128);
  const tieTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.05, 4), shadesMat);
  tieTip.rotation.x = Math.PI;
  tieTip.position.set(0, -0.01, 0.128);
  tieGrp.add(tieBody, tieTip);

  const goldChain = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.011, 6, 16), crownGoldMat);
  goldChain.rotation.x = Math.PI * 0.35;
  goldChain.position.set(0, 0.21, 0.08);

  const skirtFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.31, 0.32, 16, 1, true), clothMat);
  skirtFlare.position.set(0, -0.14, 0);

  // X-Suit Mythic Armor & Articulated Wings
  const xSuitGroup = new THREE.Group();
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), wingGlowMat);
  chestCore.position.set(0, 0.16, 0.135);
  const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat);
  pauldronL.position.set(-0.22, 0.24, 0);
  pauldronL.rotation.z = 0.55;
  const pauldronR = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat);
  pauldronR.position.set(0.22, 0.24, 0);
  pauldronR.rotation.z = -0.55;

  const wingLeftPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.07, 0.18, -0.13);
  const wingRightPivot = new THREE.Group();
  wingRightPivot.position.set(0.07, 0.18, -0.13);

  for (let b = 0; b < 4; b++) {
    const bladeLen = 0.56 - b * 0.085;
    const angleSpread = 0.24 + b * 0.24;
    const lBlade = new THREE.Mesh(new THREE.BoxGeometry(bladeLen, 0.055, 0.014), b % 2 === 0 ? armorMat : wingGlowMat);
    lBlade.position.set(-Math.cos(angleSpread) * bladeLen * 0.52, Math.sin(angleSpread) * bladeLen * 0.48 - b * 0.06, -0.05);
    lBlade.rotation.z = -angleSpread;
    lBlade.rotation.y = 0.22;
    wingLeftPivot.add(lBlade);

    const rBlade = new THREE.Mesh(new THREE.BoxGeometry(bladeLen, 0.055, 0.014), b % 2 === 0 ? armorMat : wingGlowMat);
    rBlade.position.set(Math.cos(angleSpread) * bladeLen * 0.52, Math.sin(angleSpread) * bladeLen * 0.48 - b * 0.06, -0.05);
    rBlade.rotation.z = angleSpread;
    rBlade.rotation.y = -0.22;
    wingRightPivot.add(rBlade);
  }
  xSuitGroup.add(chestCore, pauldronL, pauldronR, wingLeftPivot, wingRightPivot);

  spineMount.add(furCollar, scarfWrap, tieGrp, goldChain, skirtFlare, xSuitGroup);

  for (const grp of [headMount, spineMount]) {
    grp.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = castShadow;
        o.receiveShadow = true;
      }
    });
  }

  let activeFaceTex: THREE.Texture | null = null;
  let lastFaceDataUrl: string | undefined;

  return {
    headMount,
    spineMount,
    updateLook: (creatureId, equippedSkins, xSuitLevel = 1, faceDataUrl, archetype) => {
      const spec = CREATURE_CATALOG.find((c) => c.id === creatureId) ?? CREATURE_CATALOG[0];
      const eq = normalizeEquippedSkins(equippedSkins);
      const xSpec =
        eq.xsuit && eq.xsuit !== 'xsuit_none'
          ? XSUIT_CATALOG.find((x) => x.id === eq.xsuit)
          : undefined;

      hairMat.color.setHex(xSpec ? xSpec.secondaryHex : spec.hairHex);
      hairTipMat.color.setHex(xSpec ? xSpec.accentHex : spec.secondaryHairHex ?? spec.accentHex);
      crownGoldMat.color.setHex(xSpec ? xSpec.accentHex : spec.accentHex);
      crownGoldMat.emissive.setHex(xSpec ? xSpec.auraHex : spec.accentHex);
      topiBandMat.color.setHex(spec.headbandHex ?? spec.primaryHex);
      clothMat.color.setHex(spec.primaryHex);
      collarMat.color.setHex(spec.primaryHex === 0x18181b ? 0xf8fafc : spec.accentHex);
      faceSkinMat.color.setHex(spec.skinToneHex);
      faceHairMat.color.setHex(spec.hairHex);

      // Show sculpted visible 3D face behind Soldier visor / on Xbot, or custom uploaded photo on any character
      const hasPhoto = Boolean(faceDataUrl);
      const showFaceMesh = archetype !== 'michelle' || hasPhoto;
      faceGroup.visible = showFaceMesh;
      faceBacking.visible = showFaceMesh && archetype !== 'michelle';
      faceFeaturesGrp.visible = showFaceMesh && !hasPhoto && archetype !== 'michelle';

      if (faceDataUrl !== lastFaceDataUrl) {
        lastFaceDataUrl = faceDataUrl;
        if (!faceDataUrl) {
          facePhotoDisc.visible = false;
          facePhotoMat.map = null;
          facePhotoMat.needsUpdate = true;
          if (activeFaceTex) {
            activeFaceTex.dispose();
            activeFaceTex = null;
          }
        } else {
          loadFaceCanvasTexture(faceDataUrl)
            .then((tex) => {
              if (lastFaceDataUrl !== faceDataUrl) {
                tex.dispose();
                return;
              }
              activeFaceTex?.dispose();
              activeFaceTex = tex;
              facePhotoMat.map = tex;
              facePhotoMat.needsUpdate = true;
              facePhotoDisc.visible = true;
              faceFeaturesGrp.visible = false;
            })
            .catch(() => {});
        }
      }

      // Hairstyle selection
      const hs = spec.hairStyle ?? 'short_quiff';
      const hideHairForTop = Boolean(spec.hatStyle === 'boonie' || spec.hatStyle === 'spetsnaz');
      hairGroup.visible = !hideHairForTop && !xSpec;
      hairCap.visible = spec.isFemale || hs !== 'short_quiff';
      ponytailGrp.visible = hs === 'ponytail';
      longHairGrp.visible = hs === 'long_straight' || hs === 'flame_long';
      bobGrp.visible = hs === 'wavy_bob';
      quiffMesh.visible = !spec.isFemale && hs === 'short_quiff';

      // Headgear & X-Suit halo
      haloCrownGrp.visible = spec.hatStyle === 'halo_crown' || Boolean(xSpec);
      pahadiCrownGrp.visible = !xSpec && spec.hatStyle === 'pahadi_crown';
      boonieGrp.visible = !xSpec && spec.hatStyle === 'boonie';
      headbandMesh.visible = !xSpec && Boolean(spec.headbandHex);

      // Face gear
      shadesGrp.visible = !hasPhoto && Boolean(spec.hasShades);
      halfMask.visible = !hasPhoto && Boolean(spec.hasHalfMask);

      // Torso accessories
      furCollar.visible = !xSpec && Boolean(spec.hasFurCollar);
      scarfWrap.visible = !xSpec && Boolean(spec.hasScarf);
      tieGrp.visible = !xSpec && Boolean(spec.hasTie);
      goldChain.visible = !xSpec && Boolean(spec.hasGoldChain);
      skirtFlare.visible = !xSpec && Boolean(spec.isDress);

      // Mythic X-Suit wings + armor
      if (xSpec && xSpec.wingStyle !== 'none') {
        xSuitGroup.visible = true;
        armorMat.color.setHex(xSpec.primaryHex);
        armorMat.emissive.setHex(xSpec.secondaryHex);
        wingGlowMat.color.setHex(xSpec.accentHex);
        wingGlowMat.emissive.setHex(xSpec.auraHex);
        wingGlowMat.emissiveIntensity = 0.45 + Math.max(0, xSuitLevel - 1) * 0.18;
        const wingScale = 0.88 + Math.min(4, Math.max(0, xSuitLevel - 1)) * 0.1;
        wingLeftPivot.scale.setScalar(wingScale);
        wingRightPivot.scale.setScalar(wingScale);
      } else {
        xSuitGroup.visible = false;
      }
    },
    animate: (timeSec) => {
      if (haloCrownGrp.visible) {
        haloCrownGrp.rotation.z = timeSec * 0.55;
      }
      if (xSuitGroup.visible) {
        const flap = Math.sin(timeSec * 2.2) * 0.1;
        wingLeftPivot.rotation.y = 0.16 + flap;
        wingRightPivot.rotation.y = -0.16 - flap;
        chestCore.rotation.y = timeSec * 2.4;
      }
    },
    dispose: () => {
      activeFaceTex?.dispose();
      activeFaceTex = null;
      for (const m of [
        hairMat,
        hairTipMat,
        crownGoldMat,
        topiBandMat,
        shadesMat,
        maskMat,
        armorMat,
        wingGlowMat,
        collarMat,
        clothMat,
        faceSkinMat,
        faceScleraMat,
        faceIrisMat,
        facePupilMat,
        faceHairMat,
        faceLipMat,
        facePhotoMat,
      ]) {
        m.dispose();
      }
      for (const grp of [headMount, spineMount]) {
        grp.traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (g) g.dispose();
        });
      }
    },
  };
}

function parseHexColor(hexStr: string | undefined, fallback: number): number {
  if (!hexStr) return fallback;
  const parsed = parseInt(hexStr.replace('#', ''), 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function resolveSkinTint(skinId: string | undefined, fallback: number): number {
  if (!skinId) return fallback;
  return ALL_SKIN_CATALOG.find((s) => s.id === skinId)?.primaryHex ?? fallback;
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

/**
 * Skeleton-agnostic bone segment aimer in `root` local space (+Z = forward/front, +Y = up, +X = char-left, -X = char-right).
 * Works identically on Soldier.glb, Michelle.glb, Xbot.glb, and arbitrary custom Mixamo/Blender rigs.
 */
function aimBoneSegmentInRootSpace(
  root: THREE.Object3D,
  bone: THREE.Object3D | null,
  childBone: THREE.Object3D | null,
  dx: number,
  dy: number,
  dz: number,
  blend = 1
): void {
  if (!bone || !childBone || !bone.parent) return;
  bone.updateWorldMatrix(true, false);
  childBone.updateWorldMatrix(true, false);

  bone.getWorldPosition(_tmpVec);
  childBone.getWorldPosition(_tmpVec2);
  root.worldToLocal(_tmpVec);
  root.worldToLocal(_tmpVec2);

  _tmpDirA.subVectors(_tmpVec2, _tmpVec);
  if (_tmpDirA.lengthSq() < 1e-6) return;
  _tmpDirA.normalize();

  _tmpDirB.set(dx, dy, dz);
  if (_tmpDirB.lengthSq() < 1e-6) return;
  _tmpDirB.normalize();

  // Compute rotation in root space from current bone direction to desired root direction
  _tmpQuat.setFromUnitVectors(_tmpDirA, _tmpDirB);

  root.getWorldQuaternion(_rootWorldQuat);
  bone.parent.getWorldQuaternion(_parentWorldQuat);
  bone.getWorldQuaternion(_tmpQuat2);

  // Convert root-space delta rotation to world space: deltaWorld = R_world * deltaRoot * inv(R_world)
  _tmpQuat3
    .copy(_rootWorldQuat)
    .multiply(_tmpQuat)
    .multiply(_tmpQuat4.copy(_rootWorldQuat).invert());

  // Target world quaternion -> target local quaternion
  _tmpQuat3.multiply(_tmpQuat2);
  const targetLocal = _tmpQuat4.copy(_parentWorldQuat).invert().multiply(_tmpQuat3);

  if (blend >= 0.999) {
    bone.quaternion.copy(targetLocal);
  } else {
    bone.quaternion.slerp(targetLocal, blend);
  }
  bone.updateMatrix();
  bone.updateWorldMatrix(false, false);
  childBone.updateMatrixWorld(false);
}

/**
 * Applies a spine/torso rotation in `root` local space (+X = pitch forward down, +Y = turn left, +Z = lean right/left)
 */
function tiltSpineInRootSpace(
  root: THREE.Object3D,
  bone: THREE.Object3D | null,
  rx: number,
  ry: number,
  rz: number
): void {
  if (!bone || !bone.parent) return;
  bone.updateWorldMatrix(true, false);
  root.getWorldQuaternion(_rootWorldQuat);
  bone.parent.getWorldQuaternion(_parentWorldQuat);
  bone.getWorldQuaternion(_tmpQuat2);

  _tmpEuler.set(rx, ry, rz, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpQuat3
    .copy(_rootWorldQuat)
    .multiply(_tmpQuat)
    .multiply(_tmpQuat4.copy(_rootWorldQuat).invert())
    .multiply(_tmpQuat2);
  bone.quaternion.copy(_parentWorldQuat.invert().multiply(_tmpQuat3));
  bone.updateMatrix();
  bone.updateWorldMatrix(false, false);
}

function applyBoneEmoteAndWeaponPose(
  root: THREE.Object3D,
  bones: SkeletonBoneRefs,
  opts: {
    activeEmote?: EmoteId | null;
    emotePhaseSec?: number;
    lobbyStance: boolean;
    isShooting: boolean;
    unarmed: boolean;
    parachuting: boolean;
    freefalling: boolean;
    diveFactor?: number;
    steerBank?: number;
    airborne?: boolean;
    landingImpact?: number;
    landingFlip?: number;
    knocked: boolean;
    dead?: boolean;
    deathProgress?: number;
    posture: PlayerPosture;
    shootBlend: number;
    timeSec: number;
    hasDanceClip: boolean;
  }
): void {
  root.updateWorldMatrix(false, true);

  if (opts.dead) {
    const dp = THREE.MathUtils.clamp(opts.deathProgress ?? 1, 0, 1);
    tiltSpineInRootSpace(root, bones.spine, -0.06 * dp, 0.08 * dp, 0.05 * dp);
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.78, -0.42, 0.44, dp);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.68, -0.52, 0.48, dp);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.78, -0.45, 0.42, dp);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.65, -0.55, 0.50, dp);
    return;
  }

  if (opts.activeEmote) {
    const et = opts.emotePhaseSec ?? 0;

    if (opts.activeEmote === 'salute') {
      // Standing tall, right hand raised crisply IN FRONT of right brow (+Z front!)
      tiltSpineInRootSpace(root, bones.spine, -0.05, 0, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.52, 0.25, 0.82, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.36, 0.88, 0.30, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.14, -0.96, 0.24, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.06, -0.92, 0.38, 1);
    } else if (opts.activeEmote === 'wave') {
      // Friendly wave IN FRONT & above right shoulder (+Z front, side-to-side X wag)
      const wag = Math.sin(et * 9.5) * 0.38;
      tiltSpineInRootSpace(root, bones.spine, -0.04, 0, Math.sin(et * 4.75) * 0.06);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.45 + wag * 0.2, 0.72, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, wag, 0.88, 0.38, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.16, -0.95, 0.25, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.08, -0.90, 0.42, 1);
    } else if (opts.activeEmote === 'clap') {
      // Both arms brought cleanly IN FRONT of sternum clapping together (+Z front)
      const clapSpread = 0.06 + Math.abs(Math.sin(et * 9.5)) * 0.46;
      tiltSpineInRootSpace(root, bones.spine, 0.06, 0, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.32, -0.42, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.48 - clapSpread, 0.28, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.32, -0.42, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.48 + clapSpread, 0.28, 0.85, 1);
    } else if (opts.activeEmote === 'flex') {
      // Double bicep pose slightly forward (+Z front) so palms face viewer
      const pulse = 0.08 * Math.sin(et * 6.0);
      tiltSpineInRootSpace(root, bones.spine, -0.10, 0, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.82, 0.24 + pulse, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.20, 0.92, 0.34, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.82, 0.24 + pulse, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.20, 0.92, 0.34, 1);
    } else if (opts.activeEmote === 'pushups') {
      // Body pitched forward face-down toward ground; arms press downward toward floor (-Y, +Z)
      const pump = (Math.sin(et * 5.2) + 1) * 0.5;
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.22 - pump * 0.16, -0.92 + pump * 0.22, 0.30, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.04, -0.98, 0.18, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.22 + pump * 0.16, -0.92 + pump * 0.22, 0.30, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.04, -0.98, 0.18, 1);
    } else if (opts.activeEmote === 'victory_dance' && !opts.hasDanceClip) {
      // Energetic front-facing celebratory bounce for custom GLBs lacking dance clip
      const groove = Math.sin(et * 7.5);
      tiltSpineInRootSpace(root, bones.spine, 0.05, groove * 0.18, groove * 0.08);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.45, 0.52 + groove * 0.28, 0.72, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.18, 0.84, 0.50, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.45, 0.52 - groove * 0.28, 0.72, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.18, 0.84, 0.50, 1);
    } else if (opts.activeEmote === 'penguin_glide') {
      const flap = Math.sin(et * 12.0);
      const waddle = Math.sin(et * 8.0);
      tiltSpineInRootSpace(root, bones.spine, 0.06, waddle * 0.15, waddle * 0.14);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.82, -0.35 + flap * 0.36, 0.32, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.86, -0.25 + flap * 0.42, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.82, -0.35 - flap * 0.36, 0.32, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.86, -0.25 - flap * 0.42, 0.36, 1);
    } else if (opts.activeEmote === 'frost_crown') {
      const sway = Math.sin(et * 4.5) * 0.08;
      tiltSpineInRootSpace(root, bones.spine, -0.12, sway, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.36, 0.86, 0.54, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.1, 0.96, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, -0.22, 0.78, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.28, 0.32, 0.86, 1);
    } else if (opts.activeEmote === 'snowboard_shred') {
      const carve = Math.sin(et * 5.8);
      tiltSpineInRootSpace(root, bones.spine, 0.12, 0.35 + carve * 0.18, -carve * 0.12);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.85, 0.08 + carve * 0.25, 0.38, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.78, 0.18 + carve * 0.2, 0.46, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.85, 0.08 - carve * 0.25, 0.38, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.78, 0.18 - carve * 0.2, 0.46, 1);
    } else if (opts.activeEmote === 'blizzard_howl') {
      const beat = Math.sin(et * 10.5);
      const roar = Math.min(1, Math.max(0, (et - 0.55) * 3.0));
      tiltSpineInRootSpace(root, bones.spine, -0.24 * roar, beat * 0.1 * (1 - roar), 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.58 - roar * 0.28, -0.15 + roar * 0.88, 0.62, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.26 - roar * 0.18, 0.38 + roar * 0.55, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.58 + roar * 0.28, -0.15 + roar * 0.88, 0.62, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.26 + roar * 0.18, 0.38 + roar * 0.55, 0.76, 1);
    } else if (opts.activeEmote === 'blade_katana') {
      const slash = Math.sin(et * 7.2);
      tiltSpineInRootSpace(root, bones.spine, 0.1, slash * 0.36, slash * 0.1);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.35 + slash * 0.68, 0.32 - slash * 0.45, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, slash * 0.65, 0.38, 0.82, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, -0.38, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.22, -0.18, 0.9, 1);
    } else if (opts.activeEmote === 'champion_mvp') {
      const sway = Math.sin(et * 3.8);
      tiltSpineInRootSpace(root, bones.spine, -0.12, sway * 0.18, sway * 0.06);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.42, 0.84, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.15, 0.96, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.42, 0.84, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.15, 0.96, 0.36, 1);
    } else if (opts.activeEmote === 'backflip_gun') {
      const t = THREE.MathUtils.clamp(et / 2.6, 0, 1);
      const tucked = t >= 0.14 && t < 0.72;
      if (tucked) {
        tiltSpineInRootSpace(root, bones.spine, 0.18, 0, 0);
        aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.08, -0.68, 0.78, 0.92);
        aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.78, -0.66, 0.92);
        aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.08, -0.72, 0.72, 0.92);
        aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.78, -0.62, 0.92);
      } else {
        tiltSpineInRootSpace(root, bones.spine, -0.08, t >= 0.72 ? -0.16 : 0, 0);
      }
      if (!opts.unarmed) {
        if (t >= 0.72) {
          aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.22, 0.68, 0.66, 0.95);
          aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.1, 0.92, 0.42, 0.95);
          aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.28, -0.45, 0.82, 0.92);
          aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.35, 0.35, 0.86, 0.92);
        } else {
          aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.2, -0.52, 0.82, 0.94);
          aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.48, 0.25, 0.84, 0.94);
          aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.22, -0.5, 0.82, 0.94);
          aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.42, 0.28, 0.86, 0.94);
        }
      }
    }
    return;
  }

  if (opts.knocked) {
    return;
  }

  if (opts.freefalling) {
    // Belly-to-earth X-arch glide -> head-first streamlined dive as diveFactor -> 1
    const dive = THREE.MathUtils.clamp(opts.diveFactor ?? 0, 0, 1);
    const flutter = Math.sin(opts.timeSec * (14 + dive * 8)) * 0.08;
    tiltSpineInRootSpace(root, bones.spine, THREE.MathUtils.lerp(-0.24, -0.08, dive), 0, flutter * 0.45);
    const armOutX = THREE.MathUtils.lerp(0.85, 0.36, dive);
    const armBackZ = THREE.MathUtils.lerp(-0.38, -0.78, dive);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, armOutX, 0.28 + flutter, armBackZ, 0.94);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, armOutX * 0.56, THREE.MathUtils.lerp(0.68, 0.32, dive), armBackZ, 0.92);
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -armOutX, 0.28 - flutter, armBackZ, 0.94);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -armOutX * 0.56, THREE.MathUtils.lerp(0.68, 0.32, dive), armBackZ, 0.92);
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, THREE.MathUtils.lerp(0.26, 0.12, dive), -0.82, -0.34 + flutter, 0.90);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, THREE.MathUtils.lerp(0.14, 0.06, dive), -0.62, THREE.MathUtils.lerp(-0.68, -0.35, dive), 0.88);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -THREE.MathUtils.lerp(0.26, 0.12, dive), -0.82, -0.34 - flutter, 0.90);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -THREE.MathUtils.lerp(0.14, 0.06, dive), -0.62, THREE.MathUtils.lerp(-0.68, -0.35, dive), 0.88);
    return;
  }

  if (opts.parachuting) {
    // Canopy suspension pose: both hands gripping overhead risers, knees tucked naturally
    const sway = Math.sin(opts.timeSec * 3.2) * 0.06;
    tiltSpineInRootSpace(root, bones.spine, 0.08, 0, sway * 0.5);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, 0.88, 0.18, 0.95);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.12, 0.96, 0.14, 0.95);
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.34, 0.88, 0.18, 0.95);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.12, 0.96, 0.14, 0.95);
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.08, -0.78, 0.58 + sway, 0.90);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.88, -0.32, 0.88);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.08, -0.84, 0.44 - sway, 0.90);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.88, -0.32, 0.88);
    return;
  }

  // Mid-air Jump Tuck, Touchdown Combat Flip & Knee-Compression Landing poses
  const lf = THREE.MathUtils.clamp(opts.landingFlip ?? 0, 0, 1);
  if (lf > 0.01 && lf < 0.99) {
    const tuck = Math.sin(lf * Math.PI);
    tiltSpineInRootSpace(root, bones.spine, 0.32 * tuck, 0, 0);
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.08, -0.62, 0.82, 0.94 * tuck);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.78, -0.68, 0.94 * tuck);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.08, -0.62, 0.82, 0.94 * tuck);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.78, -0.68, 0.94 * tuck);
  } else if (opts.airborne) {
    tiltSpineInRootSpace(root, bones.spine, 0.12, 0, 0);
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.08, -0.68, 0.72, 0.92);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.78, -0.62, 0.92);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.08, -0.82, 0.56, 0.92);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.82, -0.56, 0.92);
    if (opts.unarmed) {
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.34, 0.18, 0.62, 0.85);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, 0.22, 0.62, 0.85);
      return;
    }
  } else if ((opts.landingImpact ?? 0) > 0.01) {
    const imp = Math.sin(THREE.MathUtils.clamp(opts.landingImpact ?? 0, 0, 1) * Math.PI);
    tiltSpineInRootSpace(root, bones.spine, 0.22 * imp, 0, 0);
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.06, -0.74, 0.66, 0.85 * imp);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.76, -0.64, 0.85 * imp);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.06, -0.74, 0.66, 0.85 * imp);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.76, -0.64, 0.85 * imp);
  }

  if (opts.unarmed) {
    return;
  }

  // Two-handed Weapon Grip Pose in root (+Z front) space — works identically for all GLBs
  if (opts.lobbyStance) {
    // BGMI Tactical Chest-Ready Hold: Rifle held angled across front of chest with BOTH hands
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.22, -0.58, 0.78, 0.92);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.52, 0.22, 0.82, 0.92);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.22, -0.52, 0.82, 0.92);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.42, 0.26, 0.87, 0.92);
  } else {
    // Combat Forward Aim Hold: Right shoulder & hand high aiming +Z forward, Left hand forward on handguard
    const recoilLift = opts.shootBlend * (0.14 + (opts.isShooting ? Math.sin(opts.timeSec * 44) * 0.06 : 0));
    tiltSpineInRootSpace(root, bones.spine, -recoilLift * 0.25, 0, 0);
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.14, -0.24 + recoilLift * 0.35, 0.96, 0.94);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.10, 0.20 + recoilLift * 0.25, 0.97, 0.94);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.18, -0.34 + recoilLift * 0.2, 0.92, 0.94);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.32, 0.26 + recoilLift * 0.2, 0.91, 0.94);
  }
}

function updateWeaponGripTransform(
  root: THREE.Object3D,
  bones: SkeletonBoneRefs,
  weaponGroup: THREE.Object3D,
  opts: {
    lobbyStance: boolean;
    posture: PlayerPosture;
    drawDrop?: number;
    drawTilt?: number;
    recoilZ?: number;
    recoilPitch?: number;
    shootBlend: number;
    peekLean?: number;
  }
): void {
  if (bones.rightHand) {
    bones.rightHand.updateWorldMatrix(true, false);
    bones.rightHand.getWorldPosition(_handRightRoot);
    root.worldToLocal(_handRightRoot);
    weaponGroup.position.copy(_handRightRoot);
    weaponGroup.position.y += 0.03 + (opts.drawDrop ?? 0);
    weaponGroup.position.z += (opts.recoilZ ?? 0);
  } else {
    const yOff = opts.posture === 'prone' ? 0.36 : opts.posture === 'crouch' ? 0.92 : 1.28;
    weaponGroup.position.set(-0.14 - (opts.peekLean ?? 0) * 0.12, yOff + (opts.drawDrop ?? 0), 0.36 + (opts.recoilZ ?? 0));
  }

  if (opts.lobbyStance) {
    // Aim weapon cleanly forward-across-chest from RightHand toward LeftHand (never sideways out behind back!)
    if (bones.rightHand && bones.leftHand) {
      bones.leftHand.getWorldPosition(_handLeftRoot);
      root.worldToLocal(_handLeftRoot);
      _aimDirRoot.subVectors(_handLeftRoot, _handRightRoot);
      _aimDirRoot.z = Math.max(0.32, Math.abs(_aimDirRoot.z) + 0.36);
      _aimDirRoot.y = THREE.MathUtils.clamp(_aimDirRoot.y + 0.08, -0.15, 0.28);
      if (_aimDirRoot.lengthSq() > 1e-4) {
        _aimDirRoot.normalize();
        _tmpQuat.setFromUnitVectors(_tmpAxisZ, _aimDirRoot);
        weaponGroup.quaternion.copy(_tmpQuat);
        if (opts.drawTilt) {
          weaponGroup.rotateZ(opts.drawTilt);
        }
        return;
      }
    }
    _aimDirRoot.set(0.42, 0.08, 0.90).normalize();
    weaponGroup.quaternion.setFromUnitVectors(_tmpAxisZ, _aimDirRoot);
    if (opts.drawTilt) weaponGroup.rotateZ(opts.drawTilt);
  } else {
    // Combat stance: barrel ALWAYS aims straight ahead along +Z toward target crosshair
    const pitchLift = (opts.recoilPitch ?? 0) - opts.shootBlend * 0.055;
    _aimDirRoot.set(0, Math.sin(pitchLift), Math.cos(pitchLift)).normalize();
    _weaponTargetPos.copy(weaponGroup.position).add(_aimDirRoot);
    weaponGroup.quaternion.setFromUnitVectors(_tmpAxisZ, _aimDirRoot);
    if (opts.drawTilt) weaponGroup.rotateZ(opts.drawTilt);
  }
}

export class GlbPetAnimator {
  public readonly root = new THREE.Group();
  private readonly orientPivot = new THREE.Group();
  private readonly shadowDisc: THREE.Mesh;
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips: {
    idle?: THREE.AnimationClip;
    walk?: THREE.AnimationClip;
    run?: THREE.AnimationClip;
    dance?: THREE.AnimationClip;
  } = {};
  private currentAction: THREE.AnimationAction | null = null;
  private currentRole: 'idle' | 'walk' | 'run' | 'dance' = 'idle';
  private readonly petId: Exclude<PetId, 'none'>;
  private readonly archetype: GlbPetArchetype;
  private readonly bodyMaterials: THREE.MeshStandardMaterial[] = [];

  constructor(
    petId: Exclude<PetId, 'none'>,
    variantId: PetVariantId,
    castShadow: boolean
  ) {
    this.petId = petId;
    this.archetype = getPetGlbArchetype(petId);
    this.root.name = 'GlbPetRoot';
    this.root.add(this.orientPivot);

    // Soft radial ground contact shadow so every companion reads planted on terrain & turntable
    this.shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.76),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.012;
    this.root.add(this.shadowDisc);

    const tpl = cachedTemplates[this.archetype];
    if (!tpl) {
      this.model = new THREE.Group();
      this.mixer = new THREE.AnimationMixer(this.model);
      return;
    }

    this.model = SkeletonUtils.clone(tpl.scene);
    this.model.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(this.model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const targetH =
      this.archetype === 'parrot'
        ? 0.52
        : this.archetype === 'stork'
        ? 0.68
        : this.archetype === 'flamingo'
        ? 0.72
        : this.archetype === 'robot'
        ? 0.8
        : this.archetype === 'horse'
        ? 0.78
        : 0.66;
    const span = Number.isFinite(rawSize.y) && rawSize.y > 0.02 ? rawSize.y : 1;
    const norm = THREE.MathUtils.clamp(targetH / span, 0.001, 100);
    this.model.scale.multiplyScalar(norm);
    this.model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(this.model);
    const scaledSize = new THREE.Vector3();
    scaledBox.getSize(scaledSize);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    this.model.position.x -= center.x;
    this.model.position.z -= center.z;
    this.model.position.y -= scaledBox.min.y;

    this.model.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        if (!mesh.geometry.attributes.normal) {
          mesh.geometry.computeVertexNormals();
        }
        const orig = mesh.material;
        if (orig) {
          const cloned = Array.isArray(orig) ? orig.map((m) => m.clone()) : [orig.clone()];
          for (const m of cloned) {
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const std = m as THREE.MeshStandardMaterial;
              std.envMapIntensity = Math.max(std.envMapIntensity ?? 1, 1.15);
              const lum = 0.299 * std.color.r + 0.587 * std.color.g + 0.114 * std.color.b;
              const isFeatureMat = /eye|pupil|iris|beak|bill|mouth|nose|visor|hoof|black|dark|claw|mane|tail/i.test(std.name);
              if (this.archetype === 'robot') {
                std.roughness = isFeatureMat ? 0.14 : 0.34;
                std.metalness = isFeatureMat ? 0.45 : 0.72;
              } else if (this.archetype === 'horse') {
                std.roughness = isFeatureMat ? 0.42 : 0.68;
                std.metalness = 0.06;
              } else {
                std.roughness = isFeatureMat ? 0.28 : 0.62;
                std.metalness = 0.08;
              }
              if (!isFeatureMat && lum >= 0.12) {
                this.bodyMaterials.push(std);
              }
            }
          }
          mesh.material = Array.isArray(orig) ? cloned : cloned[0];
        }
      }
    });

    this.orientPivot.add(this.model);
    this.orientPivot.updateMatrixWorld(true);

    this.setVariant(variantId);

    const anims = tpl.animations ?? [];
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips.idle = matchClip(anims, [/survey|idle|standing/i]) ?? anims[0];
    this.clips.walk = matchClip(anims, [/walking|walk|fly|gallop/i]) ?? this.clips.idle;
    this.clips.run = matchClip(anims, [/running|run|gallop|fly|jump/i]) ?? this.clips.walk;
    this.clips.dance = matchClip(anims, [/dance|wave|thumbsup|yes|jump/i]) ?? this.clips.walk;

    if (this.clips.idle) {
      const act = this.mixer.clipAction(this.clips.idle);
      act.reset().play();
      this.currentAction = act;
    }
  }

  public setVariant(variantId: PetVariantId): void {
    const spec = PET_CATALOG.find((p) => p.id === this.petId) ?? PET_CATALOG[0];
    const v = spec.variants.find((item) => item.id === variantId) ?? spec.variants[0];
    const blend =
      this.archetype === 'robot' ? 0.12 : this.archetype === 'parrot' || this.archetype === 'flamingo' ? 0.16 : 0.18;
    _cTmp.setHex(v.bodyHex).lerp(_WHITE_COLOR, blend);
    for (const mat of this.bodyMaterials) {
      mat.color.copy(_cTmp);
      mat.needsUpdate = true;
    }
  }

  public animate(
    dt: number,
    timeSec: number,
    anim: 'idle' | 'run' | 'jump' | 'sleep' | 'fly' | 'dance' | 'love',
    speedNorm = 0
  ): void {
    const role: 'idle' | 'walk' | 'run' | 'dance' =
      anim === 'dance' || anim === 'love'
        ? 'dance'
        : anim === 'run' || anim === 'fly' || speedNorm > 0.5
        ? 'run'
        : speedNorm > 0.08
        ? 'walk'
        : 'idle';
    const nextClip = this.clips[role] ?? this.clips.idle;
    if (nextClip) {
      const next = this.mixer.clipAction(nextClip);
      next.setEffectiveTimeScale(role === 'run' ? 1.25 : anim === 'dance' ? 1.35 : 1.0);
      if (next !== this.currentAction || this.currentRole !== role) {
        next.reset().play();
        if (this.currentAction && this.currentAction !== next) {
          this.currentAction.crossFadeTo(next, 0.16, true);
        }
        this.currentAction = next;
        this.currentRole = role;
      }
    }
    this.mixer.update(Math.max(0.001, dt));

    const isBird = this.archetype === 'parrot' || this.archetype === 'flamingo' || this.archetype === 'stork';
    if (anim === 'jump') {
      const h = Math.abs(Math.sin(timeSec * 8));
      this.orientPivot.position.y = (isBird ? 0.22 : 0) + h * 0.28;
      this.orientPivot.rotation.set(0, Math.sin(timeSec * 5) * 0.22, 0);
      this.shadowDisc.scale.setScalar(0.95 - h * 0.25);
    } else if (anim === 'dance' || anim === 'love') {
      const h = Math.abs(Math.sin(timeSec * 9));
      this.orientPivot.position.y = (isBird ? 0.18 : 0) + h * 0.18;
      this.orientPivot.rotation.set(0, Math.sin(timeSec * 4.5) * 0.65, Math.sin(timeSec * 9) * 0.12);
      this.shadowDisc.scale.setScalar(0.95 - h * 0.18);
    } else if (isBird) {
      const baseH = this.archetype === 'parrot' ? 0.24 : 0.15;
      this.orientPivot.position.y = baseH + Math.sin(timeSec * 3.5) * 0.08;
      this.orientPivot.rotation.set(0, 0, 0);
      this.shadowDisc.scale.setScalar(0.76);
    } else {
      this.orientPivot.position.y = 0;
      this.orientPivot.rotation.set(0, 0, 0);
      this.shadowDisc.scale.setScalar(this.archetype === 'horse' ? 1.18 : 1.0);
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.orientPivot.remove(this.model);
    disposeObjectSubtree(this.model);
    this.shadowDisc.geometry.dispose();
    (this.shadowDisc.material as THREE.Material).dispose();
  }
}

export class GlbBotAnimator {
  public readonly root = new THREE.Group();
  private readonly leanPivot = new THREE.Group();
  private readonly orientPivot = new THREE.Group();
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Partial<Record<ClipRole, THREE.AnimationAction>> = {};
  private currentRole: ClipRole | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private shootHoldSec = 0;
  private shootBlend = 0;

  private readonly archetype: GlbCharacterArchetype;
  private readonly modelFlip180: boolean;
  private readonly bones: SkeletonBoneRefs;
  private readonly weaponBundle: WeaponVisualBundle;
  private readonly gearBundle: TacticalGearBundle;
  private readonly cosmeticRig: GlbCosmeticRig;
  private readonly shadowDisc: THREE.Mesh;
  private normScale = 1;
  private currentWeaponId: WeaponId = 'm416lite';
  private lastAppearanceSig = '';

  constructor(
    castShadow: boolean,
    creatureId: CreatureId = 'commando',
    equippedSkins?: Partial<EquippedSkins>,
    textures?: ProceduralTextureSet
  ) {
    this.root.name = 'GlbBotRoot';
    this.root.visible = false;
    this.leanPivot.add(this.orientPivot);
    this.shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.015;
    this.root.add(this.shadowDisc, this.leanPivot);

    this.archetype = getCreatureGlbArchetype(creatureId);
    const template = cachedTemplates[this.archetype] ?? cachedTemplates.soldier;

    this.weaponBundle = createWeaponVisualBundle(castShadow, textures);
    this.gearBundle = createTacticalGearBundle(castShadow);
    this.cosmeticRig = createGlbCosmeticRig(castShadow);

    if (!template) {
      this.modelFlip180 = false;
      this.model = new THREE.Group();
      this.mixer = new THREE.AnimationMixer(this.model);
      this.bones = collectSkeletonBones(this.model);
      return;
    }

    this.modelFlip180 = template.flip180;
    this.model = SkeletonUtils.clone(template.scene);
    this.model.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(this.model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const heightSpan = Number.isFinite(rawSize.y) && rawSize.y > 0.02 ? rawSize.y : 1.78;
    this.normScale = THREE.MathUtils.clamp(1.78 / heightSpan, 0.01, 100);
    this.model.scale.multiplyScalar(this.normScale);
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

    cloneAndStyleMaterials(this.model, this.archetype, creatureId, equippedSkins);

    this.orientPivot.rotation.set(0, this.modelFlip180 ? Math.PI : 0, 0);
    this.orientPivot.add(this.model);
    this.bones = collectSkeletonBones(this.model);

    this.root.add(this.weaponBundle.group);
    if (this.bones.head) {
      this.gearBundle.headAnchor.scale.setScalar(1 / this.normScale);
      this.bones.head.add(this.gearBundle.headAnchor);
      this.cosmeticRig.headMount.scale.setScalar(1 / this.normScale);
      this.bones.head.add(this.cosmeticRig.headMount);
    }
    if (this.bones.spine) {
      this.gearBundle.backAnchor.scale.setScalar(1 / this.normScale);
      this.bones.spine.add(this.gearBundle.backAnchor);
      this.cosmeticRig.spineMount.scale.setScalar(1 / this.normScale);
      this.bones.spine.add(this.cosmeticRig.spineMount);
    }
    this.cosmeticRig.updateLook(creatureId, equippedSkins, 1, undefined, this.archetype);

    const clips = buildClipsForArchetype(
      cachedTemplates[this.archetype] ? this.archetype : 'soldier',
      template.animations ?? []
    );
    this.mixer = new THREE.AnimationMixer(this.model);
    if (clips.idle) this.actions.idle = this.mixer.clipAction(clips.idle);
    if (clips.walk) this.actions.walk = this.mixer.clipAction(clips.walk);
    if (clips.run) this.actions.run = this.mixer.clipAction(clips.run);
    if (clips.shoot) this.actions.shoot = this.mixer.clipAction(clips.shoot);
    if (clips.dance) this.actions.dance = this.mixer.clipAction(clips.dance);
    if (clips.sad) this.actions.sad = this.mixer.clipAction(clips.sad);
    if (clips.agree) this.actions.agree = this.mixer.clipAction(clips.agree);

    const startAction = this.actions.idle ?? this.actions.run ?? this.actions.walk;
    if (startAction) {
      startAction.reset().play();
      this.currentAction = startAction;
      this.currentRole = this.actions.idle ? 'idle' : this.actions.run ? 'run' : 'walk';
    }
  }

  public setAppearance(
    creatureId: CreatureId,
    equippedSkins?: Partial<EquippedSkins>,
    weaponId: WeaponId = 'm416lite',
    vestLevel = 0,
    helmetLevel = 0,
    bagLevel = 0
  ): void {
    const eq = normalizeEquippedSkins(equippedSkins);
    const sig = `${creatureId}|${weaponId}|${helmetLevel}|${bagLevel}|${eq.xsuit}|${eq.outfit}|${eq.gun}|${eq.helmet}|${eq.cap}|${eq.bag}`;
    if (sig === this.lastAppearanceSig) return;
    this.lastAppearanceSig = sig;
    this.currentWeaponId = weaponId;
    this.weaponBundle.setWeapon(
      weaponId,
      undefined,
      resolveSkinTint(eq.gun, parseHexColor(WEAPON_SPECS[weaponId]?.color, 0x334155))
    );
    const cSpec = CREATURE_CATALOG.find((c) => c.id === creatureId) ?? CREATURE_CATALOG[0];
    this.gearBundle.setGear({
      helmetLevel,
      bagLevel,
      helmetHex: resolveSkinTint(eq.helmet, 0x374151),
      capHex: resolveSkinTint(eq.cap, cSpec.primaryHex),
      bagHex: resolveSkinTint(eq.bag, 0x4b5563),
      accentHex: cSpec.accentHex,
      showCap: Boolean(cSpec.hasCap),
      spetsnaz: creatureId === 'survivor_classic' || helmetLevel >= 3,
    });
    cloneAndStyleMaterials(this.model, this.archetype, creatureId, equippedSkins);
    this.cosmeticRig.updateLook(creatureId, equippedSkins, 1, undefined, this.archetype);
    void vestLevel;
  }

  public update(
    dt: number,
    opts: {
      speedNorm: number;
      knocked: boolean;
      dead?: boolean;
      deathProgress?: number;
      posture: PlayerPosture;
      parachuting: boolean;
      freefalling?: boolean;
      diveFactor?: number;
      steerBank?: number;
      peekLean: number;
      isShooting?: boolean;
      activeEmote?: EmoteId | null;
      emotePhaseSec?: number;
      lobbyStance?: boolean;
      timeSec?: number;
    }
  ): void {
    if (opts.isShooting) this.shootHoldSec = 0.22;
    else this.shootHoldSec = Math.max(0, this.shootHoldSec - dt);
    this.shootBlend = THREE.MathUtils.damp(this.shootBlend, this.shootHoldSec > 0 ? 1 : 0, 14, dt);

    const spd = Math.min(1, Math.max(0, opts.speedNorm));
    const isDead = Boolean(opts.dead);
    const role: ClipRole =
      isDead && this.actions.sad
        ? 'sad'
        : opts.activeEmote === 'victory_dance' && this.actions.dance
        ? 'dance'
        : this.shootHoldSec > 0 && this.actions.shoot
        ? 'shoot'
        : spd > 0.45 && this.actions.run
        ? 'run'
        : spd > 0.06 && (this.actions.walk || this.actions.run)
        ? this.actions.walk
          ? 'walk'
          : 'run'
        : 'idle';

    const next = this.actions[role] ?? this.actions.idle;
    if (next) {
      next.setEffectiveTimeScale(isDead ? 0.55 : role === 'run' ? 0.78 + spd * 0.45 : opts.lobbyStance ? 0.92 : 1);
      if (next !== this.currentAction || this.currentRole !== role) {
        next.reset().play();
        if (this.currentAction && this.currentAction !== next) {
          this.currentAction.crossFadeTo(next, 0.16, true);
        }
        this.currentAction = next;
        this.currentRole = role;
      }
    }
    this.mixer.update(dt);

    const dp = THREE.MathUtils.clamp(opts.deathProgress ?? 1, 0, 1);
    const deathEase = 1 - Math.pow(1 - dp, 3);

    this.shadowDisc.visible = !isDead && !opts.parachuting && !opts.freefalling;

    // Outer leanPivot rotates in consistent root (+Z front) space regardless of model flip180!
    if (isDead) {
      this.leanPivot.rotation.set(-deathEase * Math.PI * 0.48, 0, deathEase * 0.16);
      this.leanPivot.position.set(
        0,
        THREE.MathUtils.lerp(opts.knocked ? 0.26 : 0.04, 0.16, deathEase),
        deathEase * 0.34
      );
      this.leanPivot.scale.set(1, 1, 1);
    } else if (opts.knocked || opts.posture === 'prone') {
      this.leanPivot.rotation.set(Math.PI * 0.46, 0, opts.peekLean * 0.08);
      this.leanPivot.position.set(0, 0.26, -0.35);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (opts.freefalling) {
      const dive = THREE.MathUtils.clamp(opts.diveFactor ?? 0, 0, 1);
      const steer = THREE.MathUtils.clamp(opts.steerBank ?? 0, -1, 1);
      // Head-down, feet-up BGMI skydiving pitch
      const pitchX = Math.PI * (0.72 + dive * 0.16);
      this.leanPivot.rotation.set(pitchX, 0, -steer * 0.34 + opts.peekLean * 0.14 + Math.sin((opts.timeSec ?? 0) * 8) * 0.04);
      this.leanPivot.position.set(0, 1.05, 0.12);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (opts.parachuting) {
      const dive = THREE.MathUtils.clamp(opts.diveFactor ?? 0, 0, 1);
      const steer = THREE.MathUtils.clamp(opts.steerBank ?? 0, -1, 1);
      this.leanPivot.rotation.set(0.08 + dive * 0.16, 0, -steer * 0.24 + opts.peekLean * 0.12 + Math.sin((opts.timeSec ?? 0) * 3.2) * 0.03);
      this.leanPivot.position.set(0, 0.06, 0);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (opts.posture === 'crouch') {
      this.leanPivot.rotation.set(0.12, 0, opts.peekLean * 0.2);
      this.leanPivot.position.set(-opts.peekLean * 0.06, -0.14, 0);
      this.leanPivot.scale.set(1, 0.78, 1);
    } else if (opts.activeEmote) {
      const et = opts.emotePhaseSec ?? 0;
      if (opts.activeEmote === 'victory_dance') {
        const extraSpin = this.actions.dance ? 0 : Math.sin(et * 4.25) * 0.35;
        this.leanPivot.rotation.set(0, extraSpin, Math.sin(et * 7.5) * 0.06);
        this.leanPivot.position.set(0, this.actions.dance ? 0 : Math.abs(Math.cos(et * 8.5)) * 0.14, 0);
      } else if (opts.activeEmote === 'pushups') {
        const pump = (Math.sin(et * 5.2) + 1) * 0.5;
        this.leanPivot.rotation.set(Math.PI * 0.44, 0, 0);
        this.leanPivot.position.set(0, 0.28 + pump * 0.18, -0.24);
      } else if (opts.activeEmote === 'penguin_glide') {
        const waddle = Math.sin(et * 8.0);
        this.leanPivot.rotation.set(0.06, waddle * 0.16, waddle * 0.14);
        this.leanPivot.position.set(0, Math.abs(Math.cos(et * 8.0)) * 0.06, 0);
      } else if (opts.activeEmote === 'snowboard_shred') {
        const carve = Math.sin(et * 5.8);
        this.leanPivot.rotation.set(0.08, -0.72 + carve * 0.22, carve * 0.14);
        this.leanPivot.position.set(0, Math.abs(carve) * 0.09, 0);
      } else if (opts.activeEmote === 'champion_mvp') {
        const hop = Math.abs(Math.sin(et * 6.5));
        this.leanPivot.rotation.set(-0.04, Math.sin(et * 3.8) * 0.18, 0);
        this.leanPivot.position.set(0, hop * 0.12, 0);
      } else if (opts.activeEmote === 'blade_katana') {
        const slash = Math.sin(et * 7.2);
        this.leanPivot.rotation.set(0.08, slash * 0.28, slash * 0.08);
        this.leanPivot.position.set(0, 0, 0);
      } else if (opts.activeEmote === 'backflip_gun') {
        const t = THREE.MathUtils.clamp(et / 2.6, 0, 1);
        const jumpArc = t < 0.72 ? Math.sin((t / 0.72) * Math.PI) : 0;
        const flipAngle =
          t < 0.14
            ? THREE.MathUtils.lerp(0, 0.34, t / 0.14)
            : t < 0.72
            ? THREE.MathUtils.lerp(0.34, -Math.PI * 2, (t - 0.14) / 0.58)
            : 0;
        this.leanPivot.rotation.set(flipAngle, Math.sin(t * Math.PI * 2) * 0.22, 0);
        this.leanPivot.position.set(0, 0.88 + jumpArc * 1.38 - (t < 0.14 ? 0.2 : 0), Math.sin(t * Math.PI) * 0.12);
      } else {
        this.leanPivot.rotation.set(0, 0, Math.sin(et * 5.5) * 0.03);
        this.leanPivot.position.set(0, 0, 0);
      }
      this.leanPivot.scale.set(1, 1, 1);
    } else {
      this.leanPivot.rotation.set(0, 0, opts.peekLean * 0.22);
      this.leanPivot.position.set(-opts.peekLean * 0.08, 0, 0);
      this.leanPivot.scale.set(1, 1, 1);
    }

    const unarmed = !this.currentWeaponId;
    const timeSec = opts.timeSec ?? 0;
    const emotePhase = opts.emotePhaseSec ?? timeSec;
    applyBoneEmoteAndWeaponPose(this.root, this.bones, {
      activeEmote: isDead ? null : opts.activeEmote,
      emotePhaseSec: emotePhase,
      lobbyStance: Boolean(opts.lobbyStance),
      isShooting: !isDead && this.shootHoldSec > 0,
      unarmed,
      parachuting: opts.parachuting,
      freefalling: Boolean(opts.freefalling),
      diveFactor: opts.diveFactor ?? 0,
      steerBank: opts.steerBank ?? 0,
      knocked: opts.knocked,
      dead: isDead,
      deathProgress: deathEase,
      posture: opts.posture,
      shootBlend: this.shootBlend,
      timeSec,
      hasDanceClip: Boolean(this.actions.dance),
    });

    this.cosmeticRig.animate(timeSec);

    const showGun =
      !isDead &&
      !unarmed &&
      !opts.parachuting &&
      !opts.freefalling &&
      !opts.knocked &&
      (!opts.activeEmote || opts.activeEmote === 'backflip_gun');
    this.weaponBundle.setVisible(showGun);
    if (showGun) {
      updateWeaponGripTransform(this.root, this.bones, this.weaponBundle.group, {
        lobbyStance: Boolean(opts.lobbyStance) || opts.activeEmote === 'backflip_gun',
        posture: opts.posture,
        shootBlend: this.shootBlend,
        peekLean: opts.peekLean,
      });
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.weaponBundle.dispose();
    this.gearBundle.dispose();
    this.cosmeticRig.dispose();
    this.orientPivot.remove(this.model);
    disposeObjectSubtree(this.model);
    this.shadowDisc.geometry.dispose();
    (this.shadowDisc.material as THREE.Material).dispose();
  }
}

export class GlbCharacterController {
  public readonly root = new THREE.Group();
  private readonly leanPivot = new THREE.Group();
  private readonly orientPivot = new THREE.Group();
  private readonly muzzleAnchor = new THREE.Object3D();

  private activeModel: THREE.Object3D | null = null;
  private activeArchetype: GlbCharacterArchetype | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Partial<Record<ClipRole, THREE.AnimationAction>> = {};
  private currentRole: ClipRole | null = null;
  private currentAction: THREE.AnimationAction | null = null;

  private bones: SkeletonBoneRefs = {
    hips: null,
    spine: null,
    spine2: null,
    head: null,
    leftShoulder: null,
    leftArm: null,
    leftForeArm: null,
    leftHand: null,
    rightShoulder: null,
    rightArm: null,
    rightForeArm: null,
    rightHand: null,
    leftUpLeg: null,
    leftLeg: null,
    leftFoot: null,
    rightUpLeg: null,
    rightLeg: null,
    rightFoot: null,
  };
  private normScale = 1;

  private weaponBundle: WeaponVisualBundle;
  private gearBundle: TacticalGearBundle;
  private cosmeticRig: GlbCosmeticRig;
  private readonly shadowDisc: THREE.Mesh;
  private loadout: GlbLoadoutConfig = {
    creatureId: 'commando',
    skinId: 'default',
    xSuitLevel: 1,
    weaponId: 'm416lite',
    vestLevel: 0,
    helmetLevel: 0,
    bagLevel: 0,
  };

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

  constructor(
    castShadow: boolean,
    onStateChange?: (state: GlbAvatarState) => void,
    textures?: ProceduralTextureSet
  ) {
    this.castShadow = castShadow;
    this.onStateChange = onStateChange;
    this.root.name = 'GlbCharacterRoot';
    this.root.visible = false;
    this.leanPivot.name = 'GlbLeanPivot';
    this.orientPivot.name = 'GlbOrientPivot';
    this.muzzleAnchor.position.set(-0.14, 1.36, 0.72);
    this.weaponBundle = createWeaponVisualBundle(castShadow, textures);
    this.gearBundle = createTacticalGearBundle(castShadow);
    this.cosmeticRig = createGlbCosmeticRig(castShadow);
    this.shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.015;
    this.leanPivot.add(this.orientPivot);
    this.root.add(this.shadowDisc, this.leanPivot, this.muzzleAnchor, this.weaponBundle.group);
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
    for (const grp of [this.cosmeticRig.headMount, this.cosmeticRig.spineMount]) {
      grp.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.castShadow = castShadow;
      });
    }
    if (!this.activeModel) return;
    this.activeModel.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = castShadow;
      }
    });
  }

  public setFlip180(flip180: boolean): void {
    this.state.flip180 = flip180;
    this.orientPivot.rotation.set(0, flip180 ? Math.PI : 0, 0);
    this.emitState();
  }

  public useBuiltinOperator(): void {
    this.state.sourceType = 'sample';
    this.ensurePresetCreatureGlb(this.loadout.creatureId);
  }

  public setLoadout(next: Partial<GlbLoadoutConfig>): void {
    const prevCreature = this.loadout.creatureId;
    this.loadout = { ...this.loadout, ...next };
    const eq = normalizeEquippedSkins(this.loadout.equippedSkins);
    const gunTint = resolveSkinTint(
      eq.gun,
      parseHexColor(WEAPON_SPECS[this.loadout.weaponId]?.color, 0x334155)
    );
    this.weaponBundle.setWeapon(this.loadout.weaponId, this.loadout.attachments, gunTint);

    const cSpec = CREATURE_CATALOG.find((c) => c.id === this.loadout.creatureId) ?? CREATURE_CATALOG[0];
    this.gearBundle.setGear({
      helmetLevel: this.loadout.helmetLevel ?? 0,
      bagLevel: this.loadout.bagLevel ?? 0,
      helmetHex: resolveSkinTint(eq.helmet, 0x374151),
      capHex: resolveSkinTint(eq.cap, cSpec.primaryHex),
      bagHex: resolveSkinTint(eq.bag, 0x4b5563),
      accentHex: cSpec.accentHex,
      showCap: Boolean(cSpec.hasCap),
      spetsnaz: this.loadout.creatureId === 'survivor_classic' || (this.loadout.helmetLevel ?? 0) >= 3,
    });

    this.cosmeticRig.updateLook(
      this.loadout.creatureId,
      this.loadout.equippedSkins,
      this.loadout.xSuitLevel ?? 1,
      this.loadout.faceDataUrl,
      this.activeArchetype
    );

    if (this.state.sourceType !== 'custom') {
      const targetArchetype = getCreatureGlbArchetype(this.loadout.creatureId);
      if (targetArchetype !== this.activeArchetype || !this.activeModel) {
        this.ensurePresetCreatureGlb(this.loadout.creatureId);
      } else if (
        this.activeModel &&
        (prevCreature !== this.loadout.creatureId || next.equippedSkins || next.skinId || next.xSuitLevel !== undefined)
      ) {
        cloneAndStyleMaterials(this.activeModel, targetArchetype, this.loadout.creatureId, this.loadout.equippedSkins);
      }
    }
  }

  public ensurePresetCreatureGlb(creatureId: CreatureId): void {
    if (this.state.sourceType === 'custom' && this.activeModel) return;
    const archetype = getCreatureGlbArchetype(creatureId);
    const labelMap: Record<GlbCharacterArchetype, string> = {
      soldier: 'Soldier.glb',
      michelle: 'Michelle.glb',
      xbot: 'Xbot.glb',
    };
    const tpl = cachedTemplates[archetype];
    if (tpl) {
      const cloned = SkeletonUtils.clone(tpl.scene);
      this.activeArchetype = archetype;
      this.installLoadedScene(
        cloned,
        tpl.animations ?? [],
        'sample',
        labelMap[archetype],
        tpl.flip180,
        archetype
      );
      cloneAndStyleMaterials(cloned, archetype, creatureId, this.loadout.equippedSkins);
      return;
    }
    void this.loadFromUrl(LOCAL_GLB_PATHS[archetype], labelMap[archetype]);
  }

  public enableExistingOrReload(
    loadSampleFallback: () => Promise<boolean>
  ): void {
    if (this.activeModel) {
      this.state.enabled = true;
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
    explicitFlip180?: boolean
  ): Promise<boolean> {
    const seq = ++this.loadSeq;
    const arch: GlbCharacterArchetype = url.includes('Michelle')
      ? 'michelle'
      : url.includes('Xbot')
      ? 'xbot'
      : 'soldier';
    const flip =
      typeof explicitFlip180 === 'boolean'
        ? explicitFlip180
        : arch === 'soldier';

    this.state = {
      ...this.state,
      sourceType: 'sample',
      sourceLabel: label,
      status: 'loading',
      flip180: flip,
      errorMessage: undefined,
    };
    this.emitState();

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(url, { signal: controller.signal });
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
      const detectedFlip =
        typeof explicitFlip180 === 'boolean'
          ? explicitFlip180
          : arch === 'soldier'
          ? true
          : arch === 'michelle' || arch === 'xbot'
          ? false
          : detectModelNeedsFlip180(gltf.scene);

      if (!cachedTemplates[arch]) {
        cachedTemplates[arch] = {
          scene: SkeletonUtils.clone(gltf.scene),
          animations: gltf.animations ?? [],
          flip180: detectedFlip,
        };
        retargetedClipCache.clear();
      }
      this.activeArchetype = arch;
      this.installLoadedScene(gltf.scene, gltf.animations ?? [], 'sample', label, detectedFlip, arch);
      cloneAndStyleMaterials(gltf.scene, arch, this.loadout.creatureId, this.loadout.equippedSkins);
      return true;
    } catch (err) {
      window.clearTimeout(timeoutId);
      if (seq !== this.loadSeq) return false;
      const message = err instanceof Error ? err.message : 'GLB load failed';
      this.state = {
        ...this.state,
        enabled: this.activeModel !== null,
        status: this.activeModel ? 'ready' : 'fallback',
        errorMessage: message,
      };
      this.root.visible = this.activeModel !== null;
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
      this.activeArchetype = null;
      const flip180 = detectModelNeedsFlip180(gltf.scene);
      this.installLoadedScene(gltf.scene, gltf.animations ?? [], 'custom', file.name, flip180, null);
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
        sourceType: this.activeModel ? prevSourceType : 'sample',
        sourceLabel: this.activeModel ? prevLabel : 'Soldier.glb',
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
    this.bones.head?.remove(this.gearBundle.headAnchor);
    this.bones.spine?.remove(this.gearBundle.backAnchor);
    this.bones.head?.remove(this.cosmeticRig.headMount);
    this.bones.spine?.remove(this.cosmeticRig.spineMount);
    this.bones = collectSkeletonBones(new THREE.Group());
    if (this.activeModel) {
      this.orientPivot.remove(this.activeModel);
      disposeObjectSubtree(this.activeModel);
      this.activeModel = null;
    }
  }

  private installLoadedScene(
    model: THREE.Object3D,
    rawClips: THREE.AnimationClip[],
    sourceType: GlbAvatarSourceType,
    sourceLabel: string,
    flip180: boolean,
    archetype: GlbCharacterArchetype | null
  ): void {
    this.clearActiveModel();

    model.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const targetHeight = 1.78;
    const heightSpan = Number.isFinite(rawSize.y) && rawSize.y > 0.02 ? rawSize.y : 1.78;
    this.normScale = THREE.MathUtils.clamp(targetHeight / heightSpan, 0.01, 100);
    model.scale.multiplyScalar(this.normScale);
    model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y -= scaledBox.min.y;

    model.traverse((obj) => {
      obj.frustumCulled = false;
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

    this.leanPivot.rotation.set(0, 0, 0);
    this.leanPivot.position.set(0, 0, 0);
    this.orientPivot.rotation.set(0, flip180 ? Math.PI : 0, 0);
    this.orientPivot.position.set(0, 0, 0);
    this.orientPivot.add(model);
    this.activeModel = model;
    this.bones = collectSkeletonBones(model);

    if (this.bones.head) {
      this.gearBundle.headAnchor.scale.setScalar(1 / this.normScale);
      this.bones.head.add(this.gearBundle.headAnchor);
      this.cosmeticRig.headMount.scale.setScalar(1 / this.normScale);
      this.bones.head.add(this.cosmeticRig.headMount);
    }
    if (this.bones.spine) {
      this.gearBundle.backAnchor.scale.setScalar(1 / this.normScale);
      this.bones.spine.add(this.gearBundle.backAnchor);
      this.cosmeticRig.spineMount.scale.setScalar(1 / this.normScale);
      this.bones.spine.add(this.cosmeticRig.spineMount);
    }
    this.cosmeticRig.updateLook(
      this.loadout.creatureId,
      this.loadout.equippedSkins,
      this.loadout.xSuitLevel ?? 1,
      this.loadout.faceDataUrl,
      this.activeArchetype
    );

    const clips =
      sourceType === 'custom'
        ? buildClipsForArchetype(null, rawClips)
        : buildClipsForArchetype(archetype, rawClips);
    this.mixer = new THREE.AnimationMixer(model);

    if (clips.idle) this.actions.idle = this.mixer.clipAction(clips.idle);
    if (clips.walk) this.actions.walk = this.mixer.clipAction(clips.walk);
    if (clips.run) this.actions.run = this.mixer.clipAction(clips.run);
    if (clips.shoot) this.actions.shoot = this.mixer.clipAction(clips.shoot);
    if (clips.dance) this.actions.dance = this.mixer.clipAction(clips.dance);
    if (clips.sad) this.actions.sad = this.mixer.clipAction(clips.sad);
    if (clips.agree) this.actions.agree = this.mixer.clipAction(clips.agree);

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
      clipNames: rawClips.map((c) => c.name || 'Unnamed'),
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

    const isDead = Boolean(u.dead);
    const speed = Math.min(1, Math.max(0, u.speedNorm));
    let desiredRole: ClipRole = 'idle';
    let targetScale = 1;

    if (isDead && this.actions.sad) {
      desiredRole = 'sad';
      targetScale = 0.55;
    } else if (u.activeEmote === 'victory_dance' && this.actions.dance) {
      desiredRole = 'dance';
      targetScale = 1.08;
    } else if (u.airborne || u.freefalling || u.parachuting) {
      // Never run mid-air! Hold quiet idle stance while jump-tuck / skydiving bones control legs
      desiredRole = this.actions.idle ? 'idle' : 'walk';
      targetScale = 0.22;
    } else if (shootingActive && this.actions.shoot) {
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

    // Keep inner orientPivot strictly at facing yaw, while outer leanPivot leans cleanly in root (+Z front) space!
    this.orientPivot.rotation.set(0, this.state.flip180 ? Math.PI : 0, 0);
    this.orientPivot.position.set(0, 0, 0);

    this.shadowDisc.visible = !isDead && !u.airborne && !u.freefalling && !u.parachuting && !u.seated;

    const dp = THREE.MathUtils.clamp(u.deathProgress ?? 1, 0, 1);
    const deathEase = 1 - Math.pow(1 - dp, 3);
    const landingCompression = Math.sin(THREE.MathUtils.clamp(u.landingImpact ?? 0, 0, 1) * Math.PI);

    if (isDead) {
      this.leanPivot.rotation.set(-deathEase * Math.PI * 0.48, 0, deathEase * 0.16);
      this.leanPivot.position.set(
        0,
        THREE.MathUtils.lerp(u.knocked ? 0.26 : 0.04, 0.16, deathEase),
        deathEase * 0.34
      );
      this.leanPivot.scale.set(1, 1, 1);
    } else if (u.knocked || u.posture === 'prone') {
      this.leanPivot.rotation.set(Math.PI * 0.46, 0, u.peekLean * 0.08);
      this.leanPivot.position.set(0, 0.26, -0.35);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (u.freefalling) {
      const dive = THREE.MathUtils.clamp(u.diveFactor ?? 0, 0, 1);
      const steer = THREE.MathUtils.clamp(u.steerBank ?? 0, -1, 1);
      // Head-down, feet-up BGMI skydiving orientation
      this.leanPivot.rotation.set(
        Math.PI * (0.72 + dive * 0.16),
        0,
        steer * 0.30 + Math.sin(u.timeSec * 8) * 0.04
      );
      this.leanPivot.position.set(0, 1.05, 0.12);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (u.parachuting) {
      const dive = THREE.MathUtils.clamp(u.diveFactor ?? 0, 0, 1);
      const steer = THREE.MathUtils.clamp(u.steerBank ?? 0, -1, 1);
      this.leanPivot.rotation.set(0.08 + dive * 0.14, 0, steer * 0.18 + Math.sin(u.timeSec * 3.2) * 0.03);
      this.leanPivot.position.set(0, 0.06, 0);
      this.leanPivot.scale.set(1, 1, 1);
    } else if ((u.landingFlip ?? 0) > 0.01 && (u.landingFlip ?? 0) < 0.99) {
      // BGMI combat forward flip/roll on parachute touchdown!
      const lf = THREE.MathUtils.clamp(u.landingFlip ?? 0, 0, 1);
      const ease = lf < 0.5 ? 2 * lf * lf : 1 - Math.pow(-2 * lf + 2, 2) * 0.5;
      const tuckArc = Math.sin(lf * Math.PI);
      this.leanPivot.rotation.set(ease * Math.PI * 2, 0, 0);
      this.leanPivot.position.set(0, 0.65 * tuckArc, 0);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (u.airborne) {
      this.leanPivot.rotation.set(0.08, 0, u.peekLean * 0.14);
      this.leanPivot.position.set(-u.peekLean * 0.06, 0.08, 0);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (u.posture === 'crouch') {
      this.leanPivot.rotation.set(0.12 + landingCompression * 0.12, 0, u.peekLean * 0.22);
      this.leanPivot.position.set(-u.peekLean * 0.06, -0.14 - landingCompression * 0.06, 0);
      this.leanPivot.scale.set(1, 0.78, 1);
    } else if (u.activeEmote) {
      const et = u.emotePhaseSec ?? 0;
      if (u.activeEmote === 'victory_dance') {
        const extraSpin = this.actions.dance ? 0 : Math.sin(et * 4.25) * 0.35;
        this.leanPivot.rotation.set(0, extraSpin, Math.sin(et * 7.5) * 0.06);
        this.leanPivot.position.set(0, this.actions.dance ? 0 : Math.abs(Math.cos(et * 8.5)) * 0.14, 0);
      } else if (u.activeEmote === 'pushups') {
        const pump = (Math.sin(et * 5.2) + 1) * 0.5;
        // +Math.PI * 0.44 around +X pitches head toward +Z front (face-down plank!)
        this.leanPivot.rotation.set(Math.PI * 0.44, 0, 0);
        this.leanPivot.position.set(0, 0.28 + pump * 0.18, -0.24);
      } else if (u.activeEmote === 'penguin_glide') {
        const waddle = Math.sin(et * 8.0);
        this.leanPivot.rotation.set(0.06, waddle * 0.16, waddle * 0.14);
        this.leanPivot.position.set(0, Math.abs(Math.cos(et * 8.0)) * 0.06, 0);
      } else if (u.activeEmote === 'snowboard_shred') {
        const carve = Math.sin(et * 5.8);
        this.leanPivot.rotation.set(0.08, -0.72 + carve * 0.22, carve * 0.14);
        this.leanPivot.position.set(0, Math.abs(carve) * 0.09, 0);
      } else if (u.activeEmote === 'champion_mvp') {
        const hop = Math.abs(Math.sin(et * 6.5));
        this.leanPivot.rotation.set(-0.04, Math.sin(et * 3.8) * 0.18, 0);
        this.leanPivot.position.set(0, hop * 0.12, 0);
      } else if (u.activeEmote === 'blade_katana') {
        const slash = Math.sin(et * 7.2);
        this.leanPivot.rotation.set(0.08, slash * 0.28, slash * 0.08);
        this.leanPivot.position.set(0, 0, 0);
      } else if (u.activeEmote === 'backflip_gun') {
        const t = THREE.MathUtils.clamp(et / 2.6, 0, 1);
        const jumpArc = t < 0.72 ? Math.sin((t / 0.72) * Math.PI) : 0;
        const flipAngle =
          t < 0.14
            ? THREE.MathUtils.lerp(0, 0.34, t / 0.14)
            : t < 0.72
            ? THREE.MathUtils.lerp(0.34, -Math.PI * 2, (t - 0.14) / 0.58)
            : 0;
        this.leanPivot.rotation.set(flipAngle, Math.sin(t * Math.PI * 2) * 0.22, 0);
        this.leanPivot.position.set(0, 0.88 + jumpArc * 1.38 - (t < 0.14 ? 0.2 : 0), Math.sin(t * Math.PI) * 0.12);
      } else if (u.activeEmote === 'salute' || u.activeEmote === 'wave') {
        this.leanPivot.rotation.set(0, 0, Math.sin(et * 5.5) * 0.03);
        this.leanPivot.position.set(0, 0, 0);
      } else {
        this.leanPivot.rotation.set(0, 0, Math.sin(et * 5.5) * 0.04);
        this.leanPivot.position.set(0, Math.abs(Math.sin(et * 7)) * 0.04, 0);
      }
      this.leanPivot.scale.set(1, 1, 1);
    } else {
      // Peek-L (-1): rotation.z = -0.25 leans torso toward +rootX (SCREEN-LEFT); Peek-R (+1): toward -rootX (SCREEN-RIGHT)
      this.leanPivot.rotation.set(landingCompression * 0.22, 0, u.peekLean * 0.25);
      this.leanPivot.position.set(-u.peekLean * 0.08, -landingCompression * 0.16, landingCompression * 0.06);
      this.leanPivot.scale.set(1, 1 - landingCompression * 0.11, 1);
    }

    const unarmed = Boolean(this.loadout.unarmed) || !this.loadout.weaponId;
    applyBoneEmoteAndWeaponPose(this.root, this.bones, {
      activeEmote: isDead ? null : u.activeEmote,
      emotePhaseSec: u.emotePhaseSec,
      lobbyStance: u.lobbyStance,
      isShooting: !isDead && shootingActive,
      unarmed,
      parachuting: u.parachuting,
      freefalling: u.freefalling,
      airborne: Boolean(u.airborne),
      landingImpact: u.landingImpact ?? 0,
      landingFlip: u.landingFlip ?? 0,
      diveFactor: u.diveFactor ?? 0,
      steerBank: u.steerBank ?? 0,
      knocked: u.knocked,
      dead: isDead,
      deathProgress: deathEase,
      posture: u.posture,
      shootBlend: this.shootBlend,
      timeSec: u.timeSec,
      hasDanceClip: Boolean(this.actions.dance),
    });

    // Keep real 3D Weapon visible and cleanly gripped in front of torso unless dead / unarmed / airborne / knocked / emoting (except backflip_gun)
    const showGun =
      !isDead &&
      !unarmed &&
      !u.knocked &&
      !u.parachuting &&
      !u.freefalling &&
      (!u.activeEmote || u.activeEmote === 'backflip_gun') &&
      !u.seated;
    this.weaponBundle.setVisible(showGun);

    if (showGun) {
      updateWeaponGripTransform(this.root, this.bones, this.weaponBundle.group, {
        lobbyStance: u.lobbyStance || u.activeEmote === 'backflip_gun',
        posture: u.posture,
        drawDrop: u.drawDrop,
        drawTilt: u.drawTilt,
        recoilZ: u.recoilZ,
        recoilPitch: u.recoilPitch,
        shootBlend: this.shootBlend,
        peekLean: u.peekLean,
      });
    }

    this.cosmeticRig.animate(u.timeSec);

    const anchorY =
      u.posture === 'prone' || u.knocked
        ? 0.42
        : u.posture === 'crouch'
        ? 0.95
        : 1.36;
    this.muzzleAnchor.position.set(-0.14 - u.peekLean * 0.22, anchorY, 0.72);
  }

  public getMuzzleWorldPosition(target: THREE.Vector3): boolean {
    if (!this.hasActiveModel()) return false;
    this.root.updateMatrixWorld(true);
    if (this.weaponBundle.group.visible) {
      this.weaponBundle.muzzlePoint.getWorldPosition(target);
      return true;
    }
    if (this.bones.rightHand) {
      this.bones.rightHand.getWorldPosition(target);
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
    this.weaponBundle.dispose();
    this.gearBundle.dispose();
    this.cosmeticRig.dispose();
    this.shadowDisc.geometry.dispose();
    (this.shadowDisc.material as THREE.Material).dispose();
  }
}
