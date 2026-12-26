import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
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
import {
  getArchetypeFaceKey,
  getArchetypeFacePbrMaps,
  getBuzzCutCapTexture,
  getNeutralPoreSkinTexture,
  getStrandHairTexture,
  isBuzzCutArchetype,
  preloadArchetypeFaces,
  type FaceArchetypeKey,
} from './faceTextures.ts';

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
  vaultProgress?: number;
  vaultKind?: 'window' | 'wall';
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

export function hasCachedCharacterGlbTemplate(archetype?: GlbCharacterArchetype): boolean {
  if (archetype) return Boolean(cachedTemplates[archetype]);
  return Boolean(cachedTemplates.soldier || cachedTemplates.michelle || cachedTemplates.xbot);
}

export function hasCachedSampleGltfTemplate(): boolean {
  return hasCachedCharacterGlbTemplate();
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
    case 'astro_bot':
      return 'robot';
    case 'himalayan_pony':
      return 'horse';
    case 'snow_leopard':
    case 'bastet_cat':
    case 'frost_kitty':
    case 'mini_dino':
    default:
      return 'fox';
  }
}

export function hasCachedPetGlbTemplate(petId: PetId): boolean {
  if (petId === 'none') return false;
  // Use dedicated sculpted 3D rigs for cat/kitty/dino/snow leopard companions so each matches its real species & look
  if (
    petId === 'bastet_cat' ||
    petId === 'frost_kitty' ||
    petId === 'mini_dino' ||
    petId === 'snow_leopard'
  ) {
    return false;
  }
  return Boolean(cachedTemplates[getPetGlbArchetype(petId)]);
}

export function shouldUseBuiltinRealisticRig(_creatureId: CreatureId, _xsuitId?: string): boolean {
  // Always prefer real high-poly rigged GLB models (Soldier.glb / Xbot.glb) over the legacy capsule rig
  return false;
}

export function getCreatureGlbArchetype(creatureId: CreatureId): GlbCharacterArchetype {
  // Use real human-proportioned tactical Soldier.glb for males (no robotic ball joints)
  // and real human female Michelle.glb for females so every character reads as a real human.
  const spec = CREATURE_CATALOG.find((c) => c.id === creatureId);
  if (spec && (spec.isFemale || spec.gender === 'woman' || spec.gender === 'girl')) {
    return 'michelle';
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
  // All bundled .glb models in /assets/models/ are uncompressed; skip remote Draco CDN fetches.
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

const inFlightTemplateFetches = new Map<string, Promise<CachedTemplate | null>>();

function fetchTemplateFromPath(
  path: string,
  expectedArchetype?: GlbCharacterArchetype | GlbPetArchetype
): Promise<CachedTemplate | null> {
  const existing = inFlightTemplateFetches.get(path);
  if (existing) return existing;
  const task = (async () => {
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
    } finally {
      inFlightTemplateFetches.delete(path);
    }
  })();
  inFlightTemplateFetches.set(path, task);
  return task;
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

let secondaryPreloadStarted = false;

function scheduleIdle(fn: () => void, fallbackMs: number): void {
  if (typeof window !== 'undefined' && typeof (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback === 'function') {
    (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(fn, { timeout: fallbackMs + 900 });
  } else {
    globalThis.setTimeout(fn, fallbackMs);
  }
}

export function preloadAllGlbTemplates(
  preferredChar: GlbCharacterArchetype = 'soldier',
  preferredPet?: GlbPetArchetype
): Promise<void> {
  const allEntries: Array<[GlbCharacterArchetype | GlbPetArchetype, string]> = [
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

  // Eagerly preload only active human GLB rigs (Soldier.glb + Michelle.glb) — drops unused 2.8MB Xbot.glb from startup!
  const primaryKeys = new Set<GlbCharacterArchetype | GlbPetArchetype>([
    'soldier',
    'michelle',
    preferredChar,
  ]);
  if (preferredPet) primaryKeys.add(preferredPet);

  if (!preloadPromise) {
    preloadPromise = (async () => {
      const primary = allEntries.filter(([k]) => primaryKeys.has(k));
      let loadedAny = false;
      await Promise.all(
        primary.map(async ([key, url]) => {
          if (!cachedTemplates[key]) {
            const tpl = await fetchTemplateFromPath(url, key);
            if (tpl) {
              cachedTemplates[key] = tpl;
              loadedAny = true;
            }
          }
        })
      );
      if (loadedAny) {
        retargetedClipCache.clear();
        notifyTemplateListeners();
      }

      if (!secondaryPreloadStarted) {
        secondaryPreloadStarted = true;
        const deferred = allEntries.filter(([k]) => !primaryKeys.has(k));
        const loadNext = (idx: number) => {
          if (idx >= deferred.length) return;
          scheduleIdle(() => {
            const [key, url] = deferred[idx];
            if (cachedTemplates[key]) {
              loadNext(idx + 1);
              return;
            }
            void fetchTemplateFromPath(url, key).then((tpl) => {
              if (tpl) {
                cachedTemplates[key] = tpl;
                retargetedClipCache.clear();
                notifyTemplateListeners();
              }
              globalThis.setTimeout(() => loadNext(idx + 1), 180);
            });
          }, idx === 0 ? 450 : 220);
        };
        loadNext(0);
      }
    })();
  } else {
    // Ensure a newly preferred archetype requested later is fetched promptly if not yet cached
    const missingPreferred = allEntries.filter(([k]) => primaryKeys.has(k) && !cachedTemplates[k]);
    if (missingPreferred.length > 0) {
      return Promise.all(
        missingPreferred.map(async ([key, url]) => {
          const tpl = await fetchTemplateFromPath(url, key);
          if (tpl) {
            cachedTemplates[key] = tpl;
            retargetedClipCache.clear();
            return true;
          }
          return false;
        })
      ).then((flags) => {
        if (flags.some(Boolean)) notifyTemplateListeners();
      });
    }
  }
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

function sanitizeOwnClipRootMotion(clip: THREE.AnimationClip): THREE.AnimationClip {
  const outTracks: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) {
      outTracks.push(track);
      continue;
    }
    const rawBoneName = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);
    if (prop === 'scale') continue;
    if (prop === 'position') {
      const key = normalizeBoneKey(rawBoneName);
      if (key !== 'hips' && key !== 'pelvis') continue;
      // Preserve vertical Y bounce/breathing while locking horizontal X/Z to bind pose
      const vals = track.values;
      if (vals.length >= 3) {
        const pinned = new Float32Array(vals.length);
        const x0 = vals[0];
        const z0 = vals[2];
        for (let i = 0; i < vals.length; i += 3) {
          pinned[i] = x0;
          pinned[i + 1] = vals[i + 1];
          pinned[i + 2] = z0;
        }
        outTracks.push(
          new THREE.VectorKeyframeTrack(track.name, track.times, pinned)
        );
      }
      continue;
    }
    outTracks.push(track);
  }
  return new THREE.AnimationClip(clip.name, clip.duration, outTracks);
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
    if (own) return sanitizeOwnClipRootMotion(own);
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
  hipsBindX: number;
  hipsBindZ: number;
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
  leftFingers: THREE.Object3D[];
  rightFingers: THREE.Object3D[];
  leftThumb: THREE.Object3D | null;
  rightThumb: THREE.Object3D | null;
}

function collectSkeletonBones(model: THREE.Object3D): SkeletonBoneRefs {
  const refs: SkeletonBoneRefs = {
    hips: null,
    hipsBindX: 0,
    hipsBindZ: 0,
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
    leftFingers: [],
    rightFingers: [],
    leftThumb: null,
    rightThumb: null,
  };

  model.traverse((obj) => {
    if (!((obj as THREE.Bone).isBone || obj.type === 'Bone')) return;
    const raw = obj.name.toLowerCase();
    const n = raw.replace(/^mixamorig[:_]?/, '');
    if (!refs.hips && (n === 'hips' || n === 'pelvis')) {
      refs.hips = obj;
      refs.hipsBindX = obj.position.x;
      refs.hipsBindZ = obj.position.z;
    }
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
    else if (/^lefthand(index|middle|ring|pinky)[123]$/.test(n)) refs.leftFingers.push(obj);
    else if (/^righthand(index|middle|ring|pinky)[123]$/.test(n)) refs.rightFingers.push(obj);
    else if (!refs.leftThumb && n === 'lefthandthumb1') refs.leftThumb = obj;
    else if (!refs.rightThumb && n === 'righthandthumb1') refs.rightThumb = obj;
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

const _boneWsTmp = new THREE.Vector3();
const _rootWsTmp = new THREE.Vector3();

function setAttachmentInverseBoneScale(
  bone: THREE.Object3D,
  attachment: THREE.Object3D,
  refRoot: THREE.Object3D
): void {
  refRoot.updateMatrixWorld(true);
  bone.getWorldScale(_boneWsTmp);
  refRoot.getWorldScale(_rootWsTmp);
  const bx = Math.abs(_boneWsTmp.x) > 1e-5 ? _rootWsTmp.x / _boneWsTmp.x : 1;
  const by = Math.abs(_boneWsTmp.y) > 1e-5 ? _rootWsTmp.y / _boneWsTmp.y : 1;
  const bz = Math.abs(_boneWsTmp.z) > 1e-5 ? _rootWsTmp.z / _boneWsTmp.z : 1;
  attachment.scale.set(
    THREE.MathUtils.clamp(bx, 0.05, 250),
    THREE.MathUtils.clamp(by, 0.05, 250),
    THREE.MathUtils.clamp(bz, 0.05, 250)
  );
}

interface SharedArmorPbrMaps {
  carbonBump: THREE.CanvasTexture;
  carbonRoughness: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  pahadiBandMap: THREE.CanvasTexture;
  flameMantleMap: THREE.CanvasTexture;
}

let cachedArmorPbrMaps: SharedArmorPbrMaps | null = null;

function getSharedArmorPbrMaps(): SharedArmorPbrMaps {
  if (cachedArmorPbrMaps) return cachedArmorPbrMaps;

  // 1. Seamless micro carbon-weave / tactical armor bump & roughness pair
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  if (bCtx && rCtx) {
    bCtx.fillStyle = '#7c7c7c';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#787878';
    rCtx.fillRect(0, 0, size, size);
    const cell = 8;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const odd = ((x / cell + y / cell) & 1) === 1;
        bCtx.fillStyle = odd ? '#9b9b9b' : '#5e5e5e';
        bCtx.fillRect(x, y, cell - 1, cell - 1);
        bCtx.fillStyle = '#404040';
        bCtx.fillRect(x + cell - 1, y, 1, cell);
        bCtx.fillRect(x, y + cell - 1, cell, 1);

        rCtx.fillStyle = odd ? '#585858' : '#8c8c8c';
        rCtx.fillRect(x, y, cell - 1, cell - 1);
      }
    }
    // Subtle machined seam lines for realism
    bCtx.strokeStyle = '#333333';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, size * 0.5);
    bCtx.lineTo(size, size * 0.5);
    bCtx.moveTo(size * 0.5, 0);
    bCtx.lineTo(size * 0.5, size);
    bCtx.stroke();
  }
  const carbonBump = new THREE.CanvasTexture(bumpCanvas);
  carbonBump.wrapS = THREE.RepeatWrapping;
  carbonBump.wrapT = THREE.RepeatWrapping;
  carbonBump.repeat.set(6, 6);
  carbonBump.colorSpace = THREE.NoColorSpace;
  carbonBump.userData.shared = true;

  const carbonRoughness = new THREE.CanvasTexture(roughCanvas);
  carbonRoughness.wrapS = THREE.RepeatWrapping;
  carbonRoughness.wrapT = THREE.RepeatWrapping;
  carbonRoughness.repeat.set(6, 6);
  carbonRoughness.colorSpace = THREE.NoColorSpace;
  carbonRoughness.userData.shared = true;

  // 2. Anisotropic brushed metal grain for X-Suit plates, wings & crowns
  const brCanvas = document.createElement('canvas');
  brCanvas.width = 256;
  brCanvas.height = 128;
  const brCtx = brCanvas.getContext('2d');
  if (brCtx) {
    brCtx.fillStyle = '#808080';
    brCtx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 420; i++) {
      const y = (i * 29) % 128;
      const alpha = 0.08 + ((i * 17) % 10) * 0.015;
      brCtx.fillStyle = i % 2 === 0 ? `rgba(220,220,220,${alpha})` : `rgba(40,40,40,${alpha})`;
      brCtx.fillRect(0, y, 256, 1);
    }
  }
  const brushedBump = new THREE.CanvasTexture(brCanvas);
  brushedBump.wrapS = THREE.RepeatWrapping;
  brushedBump.wrapT = THREE.RepeatWrapping;
  brushedBump.repeat.set(2, 2);
  brushedBump.colorSpace = THREE.NoColorSpace;
  brushedBump.userData.shared = true;

  // 3. Authentic Himachali geometric woven band for Pahadi Topi
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 256;
  pCanvas.height = 64;
  const pCtx = pCanvas.getContext('2d');
  if (pCtx) {
    pCtx.fillStyle = '#1f2937';
    pCtx.fillRect(0, 0, 256, 64);
    pCtx.fillStyle = '#991b1b';
    pCtx.fillRect(0, 12, 256, 40);
    pCtx.fillStyle = '#d97706';
    pCtx.fillRect(0, 12, 256, 5);
    pCtx.fillRect(0, 47, 256, 5);
    for (let x = 0; x < 256; x += 24) {
      pCtx.fillStyle = '#fbbf24';
      pCtx.beginPath();
      pCtx.moveTo(x + 12, 19);
      pCtx.lineTo(x + 21, 32);
      pCtx.lineTo(x + 12, 45);
      pCtx.lineTo(x + 3, 32);
      pCtx.closePath();
      pCtx.fill();
      pCtx.fillStyle = '#0f766e';
      pCtx.beginPath();
      pCtx.moveTo(x + 12, 25);
      pCtx.lineTo(x + 16, 32);
      pCtx.lineTo(x + 12, 39);
      pCtx.lineTo(x + 8, 32);
      pCtx.closePath();
      pCtx.fill();
    }
  }
  const pahadiBandMap = new THREE.CanvasTexture(pCanvas);
  pahadiBandMap.wrapS = THREE.RepeatWrapping;
  pahadiBandMap.wrapT = THREE.ClampToEdgeWrapping;
  pahadiBandMap.colorSpace = THREE.SRGBColorSpace;
  pahadiBandMap.userData.shared = true;

  // 4. Molten crimson-orange-gold gradient texture for Ignis flowing flame mantle/hair ribbons
  const fCanvas = document.createElement('canvas');
  fCanvas.width = 256;
  fCanvas.height = 128;
  const fCtx = fCanvas.getContext('2d');
  if (fCtx) {
    const grad = fCtx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, '#b91c1c');
    grad.addColorStop(0.28, '#ea580c');
    grad.addColorStop(0.62, '#fb923c');
    grad.addColorStop(0.86, '#facc15');
    grad.addColorStop(1.0, '#fef08a');
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 0, 256, 128);
    // Fine hair/flame strand striations for photorealistic sheen
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * 128;
      fCtx.fillStyle = i % 2 === 0 ? 'rgba(255,245,200,0.18)' : 'rgba(124,18,18,0.22)';
      fCtx.fillRect(0, y, 256, 2);
    }
  }
  const flameMantleMap = new THREE.CanvasTexture(fCanvas);
  flameMantleMap.colorSpace = THREE.SRGBColorSpace;
  flameMantleMap.wrapS = THREE.ClampToEdgeWrapping;
  flameMantleMap.wrapT = THREE.RepeatWrapping;
  flameMantleMap.userData.shared = true;

  cachedArmorPbrMaps = { carbonBump, carbonRoughness, brushedBump, pahadiBandMap, flameMantleMap };
  return cachedArmorPbrMaps;
}

const gunmetalSoldierMapCache = new WeakMap<THREE.Texture, THREE.CanvasTexture>();

function getGunmetalSoldierMap(srcTex: THREE.Texture): THREE.Texture {
  const cached = gunmetalSoldierMapCache.get(srcTex);
  if (cached) return cached;
  const img = srcTex.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
  if (!img || !('width' in img) || !img.width || !img.height) return srcTex;
  try {
    const W = Math.min(1024, img.width);
    const H = Math.min(1024, img.height);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return srcTex;
    ctx.drawImage(img as CanvasImageSource, 0, 0, W, H);
    const id = ctx.getImageData(0, 0, W, H);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Convert all warm tan/brown armor plates (including darker brown ridges) into crisp satin gunmetal-charcoal
      const isTanPlate = r > g * 1.06 && r > b * 1.15 && r > 42;
      const isOliveWeave = g > r * 1.02 && g > b * 1.04 && r < 120;
      if (isTanPlate) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const v = Math.max(0, Math.min(255, Math.round(24 + Math.pow(lum, 1.08) * 58)));
        d[i] = Math.round(v * 0.96);
        d[i + 1] = Math.round(v * 0.99);
        d[i + 2] = Math.min(255, Math.round(v * 1.04));
      } else if (isOliveWeave) {
        // Muted tactical olive-slate ballistic webbing (no bright neon green)
        d[i] = Math.min(255, Math.round(r * 0.86));
        d[i + 1] = Math.min(255, Math.round(g * 0.88));
        d[i + 2] = Math.min(255, Math.round(b * 0.82));
      } else {
        // Lift deep black shadows slightly so buckles, straps, gloves & boots keep crisp contour
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 48) {
          d[i] = Math.min(255, Math.round(r * 1.45 + 14));
          d[i + 1] = Math.min(255, Math.round(g * 1.48 + 16));
          d[i + 2] = Math.min(255, Math.round(b * 1.54 + 19));
        }
      }
    }
    ctx.putImageData(id, 0, 0);
    const out = new THREE.CanvasTexture(c);
    out.flipY = srcTex.flipY;
    out.colorSpace = THREE.SRGBColorSpace;
    out.wrapS = srcTex.wrapS;
    out.wrapT = srcTex.wrapT;
    out.anisotropy = 4;
    out.userData.shared = true;
    gunmetalSoldierMapCache.set(srcTex, out);
    return out;
  } catch {
    return srcTex;
  }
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
  const pbrMaps = getSharedArmorPbrMaps();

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
  void pantsSkin;

  if (archetype === 'xbot') {
    preloadArchetypeFaces();
    model.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mName = mesh.name.toLowerCase();
      if (mesh.userData.headStripped) return;
      // Strip Xbot.glb's blank mannequin head triangles above the collar (y > 1.545m, |x| < 0.14m)
      if (mName.includes('surface') || mName.includes('mesh.001')) {
        const geo = mesh.geometry as THREE.BufferGeometry | undefined;
        if (!geo || !geo.attributes.position) return;
        const pos = geo.attributes.position;
        geo.computeBoundingBox();
        const bb = geo.boundingBox;
        if (!bb || bb.max.y < 1.65 || bb.max.y > 2.2) return;
        const idx = geo.index;
        if (idx) {
          const kept: number[] = [];
          for (let t = 0; t < idx.count; t += 3) {
            const a = idx.getX(t);
            const b = idx.getX(t + 1);
            const c = idx.getX(t + 2);
            const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
            const cx = Math.abs((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3);
            const maxY = Math.max(pos.getY(a), pos.getY(b), pos.getY(c));
            if ((cy > 1.555 && cx < 0.145) || (maxY > 1.595 && cx < 0.135)) {
              continue;
            }
            kept.push(a, b, c);
          }
          if (kept.length > 0 && kept.length < idx.count) {
            const clonedGeo = geo.clone();
            clonedGeo.userData = { ...clonedGeo.userData, shared: false };
            clonedGeo.setIndex(kept);
            clonedGeo.computeBoundingBox();
            clonedGeo.computeBoundingSphere();
            mesh.geometry = clonedGeo;
          }
        }
        mesh.userData.headStripped = true;
      }
    });
  } else if (archetype === 'soldier') {
    model.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mName = mesh.name.toLowerCase();
      if (!mName.includes('vanguard_mesh') || mesh.userData.hoodStripped) return;
      const geo = mesh.geometry as THREE.BufferGeometry | undefined;
      if (!geo || !geo.attributes.position) return;
      const pos = geo.attributes.position;
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      if (!bb) return;
      const useZUp = bb.max.z > 140 && bb.max.z > bb.max.y * 2;
      const maxH = useZUp ? bb.max.z : bb.max.y;
      if (maxH < 140) return;
      const hCut = maxH - 25.0; // removes hood/helmet above collar (~158 in Soldier.glb units)
      const xHalf = 13.5; // preserves rounded shoulder pauldrons & outer collar ridge
      const getH = (i: number) => (useZUp ? pos.getZ(i) : pos.getY(i));
      const idx = geo.index;
      if (idx) {
        const kept: number[] = [];
        for (let t = 0; t < idx.count; t += 3) {
          const a = idx.getX(t);
          const b = idx.getX(t + 1);
          const c = idx.getX(t + 2);
          const ch = (getH(a) + getH(b) + getH(c)) / 3;
          const cx = Math.abs((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3);
          const maxVertH = Math.max(getH(a), getH(b), getH(c));
          // Drop hood volume AND tall spiky shoulder-collar flaps left at h=154..165, |x|=10..26
          if ((ch > hCut && cx < xHalf) || (maxVertH > maxH - 29.5 && cx < 26.5)) {
            continue;
          }
          kept.push(a, b, c);
        }
        if (kept.length > 0 && kept.length < idx.count) {
          const clonedGeo = geo.clone();
          clonedGeo.userData = { ...clonedGeo.userData, shared: false };
          clonedGeo.setIndex(kept);
          clonedGeo.computeBoundingBox();
          clonedGeo.computeBoundingSphere();
          mesh.geometry = clonedGeo;
        }
      }
      mesh.userData.hoodStripped = true;
    });
  }

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    let skip = false;
    let cur: THREE.Object3D | null = mesh;
    while (cur && cur !== model) {
      if (cur.userData?.skipStyleOverride) {
        skip = true;
        break;
      }
      cur = cur.parent;
    }
    if (skip) return;
    const origMat = mesh.material;
    if (!origMat) return;
    const srcArr = Array.isArray(origMat) ? origMat : [origMat];
    const mats = srcArr.map((m) => {
      if (m.userData?.clonedByStyle || m.userData?.skipStyleOverride) return m;
      const cloned = m.clone();
      cloned.userData = { ...cloned.userData, clonedByStyle: true };
      return cloned;
    });

    for (const m of mats) {
      if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
      const std = m as THREE.MeshStandardMaterial;
      std.transparent = false;
      std.opacity = 1;
      std.depthWrite = true;
      std.side = THREE.FrontSide;
      if (std.normalScale) {
        std.normalScale.set(
          THREE.MathUtils.clamp(std.normalScale.x, -0.85, 0.85),
          THREE.MathUtils.clamp(std.normalScale.y, -0.85, 0.85)
        );
      }
      const meshName = `${mesh.name} ${std.name}`.toLowerCase();

      const isLowerLimbOrBoot =
        meshName.includes('boot') ||
        meshName.includes('shoe') ||
        meshName.includes('foot') ||
        meshName.includes('sole') ||
        meshName.includes('leg') ||
        meshName.includes('pant');

      if (archetype === 'xbot') {
        const isBaseTactical =
          !xSuitSpec &&
          !hasCustomOutfit &&
          (creatureId === 'commando' ||
            creatureId === 'survivor_classic' ||
            creatureId === 'man_white_tactical' ||
            creatureId === 'alpine_wolf');
        const isJoint = meshName.includes('joint') || (meshName.includes('mesh') && !meshName.includes('mesh.001') && !meshName.includes('surface'));
        std.bumpMap = pbrMaps.carbonBump;
        std.bumpScale = isBaseTactical ? 0.011 : 0.014;
        std.roughnessMap = null;
        std.envMapIntensity = xSuitSpec ? 0.62 : isBaseTactical ? 0.50 : 0.46;
        if (isBaseTactical) {
          // Iconic 2018 BGMI base operator: matte dark-charcoal chest/legs + olive-drab joints & webbing
          if (isJoint && !isLowerLimbOrBoot) {
            std.color.setHex(0x4c5440);
            std.roughness = 0.68;
            std.metalness = 0.14;
          } else {
            std.color.setHex(0x2e343a);
            std.roughness = 0.58;
            std.metalness = 0.28;
          }
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0.0;
        } else if (xSuitSpec) {
          if (isJoint && !isLowerLimbOrBoot) {
            std.color.setHex(accentHex).lerp(new THREE.Color(0x1f2937), 0.32);
            std.emissive.setHex(xSuitSpec.auraHex);
            std.emissiveIntensity = 0.08;
            std.roughness = 0.38;
            std.metalness = 0.68;
          } else {
            std.color.setHex(primaryHex).lerp(new THREE.Color(0x111827), 0.28);
            std.emissive.setHex(!isLowerLimbOrBoot ? xSuitSpec.auraHex : 0x000000);
            std.emissiveIntensity = !isLowerLimbOrBoot ? 0.02 : 0.0;
            std.roughness = 0.44;
            std.metalness = 0.52;
          }
        } else {
          // Realistic matte streetwear fabric & tactical leather for boys/girls/men/women
          if (isJoint && !isLowerLimbOrBoot) {
            std.color.setHex(spec.secondaryHex ?? 0x262a30).lerp(new THREE.Color(0x1f242b), 0.20);
            std.roughness = 0.72;
            std.metalness = 0.08;
          } else {
            std.color.setHex(primaryHex).lerp(new THREE.Color(0x181c22), 0.16);
            std.roughness = 0.62;
            std.metalness = 0.16;
          }
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0.0;
        }
      } else if (archetype === 'soldier') {
        if (meshName.includes('visor')) {
          // Hide opaque dark visor void so the sculpted 3D soldier head shows cleanly
          mesh.visible = false;
          std.transparent = true;
          std.opacity = 0.0;
          std.depthWrite = false;
        } else {
          // ALWAYS preserve Soldier.glb's original hand-painted armor diffuse & normal maps
          // (olive hex-weave vest, buckles, chest plates, pouches, boots, knee pads & gloves!)
          if (std.userData.origMap === undefined) {
            std.userData.origMap = std.map ?? null;
          }
          if (std.userData.origMap) {
            std.map = std.userData.origMap as THREE.Texture;
          }
          const isBaseTactical =
            !xSuitSpec &&
            !hasCustomOutfit &&
            (creatureId === 'commando' ||
              creatureId === 'survivor_classic' ||
              creatureId === 'man_white_tactical' ||
              creatureId === 'alpine_wolf');
          const neutralArmorMap = std.userData.origMap
            ? getGunmetalSoldierMap(std.userData.origMap as THREE.Texture)
            : null;
          if (neutralArmorMap) {
            std.map = neutralArmorMap;
          }
          if (isBaseTactical) {
            // Iconic crisp daylight tactical charcoal + olive-drab ballistic weave
            _cTmp.setHex(0xffffff);
          } else if (xSuitSpec) {
            // Tint cleanly over neutral armor map so buckles & plates never turn muddy brown
            _cTmp.setHex(0xb8c0cc).lerp(new THREE.Color(xSuitSpec.primaryHex), 0.62);
          } else if (hasCustomOutfit) {
            _cTmp.setHex(primaryHex);
            const luma = _cTmp.r * 0.2126 + _cTmp.g * 0.7152 + _cTmp.b * 0.0722;
            if (luma < 0.54) {
              _cTmp.lerp(_WHITE_COLOR, THREE.MathUtils.clamp((0.54 - luma) * 1.1, 0, 0.52));
            }
          } else {
            _cTmp.setHex(primaryHex).lerp(_WHITE_COLOR, 0.38);
          }
          std.bumpMap = null;
          std.roughnessMap = null;
          std.color.copy(_cTmp);
          std.emissive.setHex(xSuitSpec && !isLowerLimbOrBoot ? xSuitSpec.auraHex : 0x000000);
          std.emissiveIntensity = xSuitSpec && !isLowerLimbOrBoot ? 0.03 : 0.0;
          std.roughness = xSuitSpec ? 0.50 : isBaseTactical ? 0.56 : 0.64;
          std.metalness = xSuitSpec ? 0.30 : isBaseTactical ? 0.24 : 0.14;
          std.envMapIntensity = xSuitSpec ? 0.68 : isBaseTactical ? 0.70 : 0.58;
        }
      } else if (archetype === 'michelle') {
        std.color.setHex(0xffffff);
        std.emissive.setHex(0x000000);
        std.emissiveIntensity = 0;
        std.roughness = xSuitSpec ? 0.68 : 0.72;
        std.metalness = xSuitSpec ? 0.08 : 0.03;
        std.envMapIntensity = xSuitSpec ? 0.68 : 0.62;
      }
      std.needsUpdate = true;
    }

    if (Array.isArray(origMat)) {
      if (mats.some((m, i) => m !== srcArr[i])) mesh.material = mats;
    } else if (mats[0] !== srcArr[0]) {
      mesh.material = mats[0];
    }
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

function buildFeatherVaneGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(length * 0.28, width * 0.88, length * 0.72, width * 0.55);
  shape.quadraticCurveTo(length * 0.94, width * 0.24, length, 0);
  shape.quadraticCurveTo(length * 0.84, -width * 0.36, length * 0.42, -width * 0.42);
  shape.quadraticCurveTo(length * 0.14, -width * 0.32, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.004);
  return geo;
}

function buildSculptedPauldronGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.095, -0.01);
  shape.quadraticCurveTo(-0.11, 0.055, -0.045, 0.082);
  shape.quadraticCurveTo(0.035, 0.092, 0.095, 0.042);
  shape.quadraticCurveTo(0.115, -0.005, 0.078, -0.038);
  shape.quadraticCurveTo(0.0, -0.025, -0.095, -0.01);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.135,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.0675);
  return geo;
}

function buildChestCrestGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.055);
  shape.lineTo(0.048, 0.018);
  shape.lineTo(0.028, -0.055);
  shape.lineTo(0, -0.078);
  shape.lineTo(-0.028, -0.055);
  shape.lineTo(-0.048, 0.018);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.006);
  return geo;
}

const cachedRealisticFaceTex: { male: THREE.CanvasTexture | null; female: THREE.CanvasTexture | null } = {
  male: null,
  female: null,
};

function getDefaultRealisticFaceTexture(isFemale = false): THREE.CanvasTexture {
  const key = isFemale ? 'female' : 'male';
  if (cachedRealisticFaceTex[key]) return cachedRealisticFaceTex[key]!;

  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(256, 256, 184, 228, 0, 0, Math.PI * 2);
    ctx.clip();

    // Multi-stop warm realistic skin tone with subtle subsurface cheek/nose warmth
    const skin = ctx.createRadialGradient(256, 222, 24, 256, 266, 252);
    if (isFemale) {
      skin.addColorStop(0, '#f7d6be');
      skin.addColorStop(0.45, '#e8b693');
      skin.addColorStop(0.82, '#c88c68');
      skin.addColorStop(1, '#986446');
    } else {
      skin.addColorStop(0, '#f0c4a0');
      skin.addColorStop(0.45, '#dca278');
      skin.addColorStop(0.82, '#b87c55');
      skin.addColorStop(1, '#8c5a3c');
    }
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, S, S);

    // Subtle organic skin micro-pore grain for photographic closeness (non-plastic)
    let seed = isFemale ? 9041 : 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 2400; i++) {
      const px = 72 + rand() * 368;
      const py = 54 + rand() * 408;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(90, 48, 28, 0.038)' : 'rgba(255, 232, 210, 0.042)';
      ctx.fillRect(px, py, 2, 2);
    }

    // Very soft forehead shadow under helmet/hood rim so eyes stay crystal clear
    const browShadow = ctx.createLinearGradient(0, 20, 0, 128);
    browShadow.addColorStop(0, 'rgba(18, 12, 10, 0.24)');
    browShadow.addColorStop(1, 'rgba(18, 12, 10, 0)');
    ctx.fillStyle = browShadow;
    ctx.fillRect(0, 0, S, 136);

    // Zygomatic cheekbone highlights & gentle temple depth shading
    for (const s of [-1, 1]) {
      const cheek = ctx.createRadialGradient(256 + s * 86, 282, 10, 256 + s * 86, 282, 68);
      cheek.addColorStop(0, isFemale ? 'rgba(218, 124, 114, 0.26)' : 'rgba(198, 116, 92, 0.16)');
      cheek.addColorStop(1, 'rgba(198, 116, 92, 0)');
      ctx.fillStyle = cheek;
      ctx.fillRect(0, 0, S, S);

      const cheekSpec = ctx.createRadialGradient(256 + s * 78, 260, 4, 256 + s * 78, 260, 38);
      cheekSpec.addColorStop(0, 'rgba(255, 238, 222, 0.24)');
      cheekSpec.addColorStop(1, 'rgba(255, 238, 222, 0)');
      ctx.fillStyle = cheekSpec;
      ctx.fillRect(0, 0, S, S);

      const temple = ctx.createRadialGradient(256 + s * 176, 256, 20, 256 + s * 176, 256, 112);
      temple.addColorStop(0, 'rgba(24, 13, 9, 0.20)');
      temple.addColorStop(1, 'rgba(24, 13, 9, 0)');
      ctx.fillStyle = temple;
      ctx.fillRect(0, 0, S, S);
    }

    // Light defined jaw contour & subtle commando stubble for male operator
    if (!isFemale) {
      const jaw = ctx.createRadialGradient(256, 404, 42, 256, 404, 146);
      jaw.addColorStop(0, 'rgba(30, 20, 14, 0.22)');
      jaw.addColorStop(0.65, 'rgba(30, 20, 14, 0.10)');
      jaw.addColorStop(1, 'rgba(30, 20, 14, 0)');
      ctx.fillStyle = jaw;
      ctx.fillRect(72, 296, 368, 208);

      ctx.fillStyle = 'rgba(26, 18, 13, 0.22)';
      for (let i = 0; i < 900; i++) {
        const px = 136 + rand() * 240;
        const py = 342 + rand() * 134;
        const dx = (px - 256) / 122;
        const dy = (py - 396) / 86;
        if (dx * dx + dy * dy < 1.0 && !(py > 350 && py < 388 && Math.abs(px - 256) < 46)) {
          ctx.fillRect(px, py, 1.6, 2.2);
        }
      }
    }

    // Soft eye-socket AO & feathered hair-stroke eyebrows
    for (const s of [-1, 1]) {
      const ex = 256 + s * 72;
      const ey = 218;
      const socket = ctx.createRadialGradient(ex, ey - 8, 8, ex, ey, 56);
      socket.addColorStop(0, 'rgba(42, 22, 14, 0.40)');
      socket.addColorStop(1, 'rgba(42, 22, 14, 0)');
      ctx.fillStyle = socket;
      ctx.fillRect(ex - 62, ey - 62, 124, 124);

      // Feathered natural eyebrow hairs
      ctx.strokeStyle = '#1b120e';
      ctx.lineCap = 'round';
      for (let h = 0; h < 22; h++) {
        const u = h / 21;
        const bx = 256 + s * (30 + u * 86);
        const by = 186 - Math.sin(u * Math.PI) * 14 + (isFemale ? -3 : 4);
        ctx.lineWidth = isFemale ? 2.4 + (1 - u) * 1.6 : 3.4 + (1 - u) * 2.4;
        ctx.beginPath();
        ctx.moveTo(bx, by + 6);
        ctx.lineTo(bx + s * 7, by - 7);
        ctx.stroke();
      }
    }

    // Ultra-crisp realistic eyes (sclera shading, radial-striated amber-brown iris, pupil, double catchlights, tearline)
    for (const s of [-1, 1]) {
      const ex = 256 + s * 72;
      const ey = 220;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, 32, isFemale ? 19 : 17, s * -0.055, 0, Math.PI * 2);
      ctx.fillStyle = '#efeae2';
      ctx.fill();
      ctx.clip();

      // Upper lid ambient shadow over top of sclera
      const lidAO = ctx.createLinearGradient(ex, ey - 20, ex, ey + 6);
      lidAO.addColorStop(0, 'rgba(28, 16, 10, 0.48)');
      lidAO.addColorStop(1, 'rgba(28, 16, 10, 0)');
      ctx.fillStyle = lidAO;
      ctx.fillRect(ex - 36, ey - 22, 72, 28);

      // Radial striated dark amber-brown iris
      const iris = ctx.createRadialGradient(ex, ey, 2, ex, ey, 16.5);
      iris.addColorStop(0, '#0c0705');
      iris.addColorStop(0.45, '#59331c');
      iris.addColorStop(0.8, '#381e10');
      iris.addColorStop(1, '#120a06');
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.arc(ex, ey, 15.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(168, 108, 62, 0.28)';
      ctx.lineWidth = 1.2;
      for (let a = 0; a < 20; a++) {
        const ang = (a / 20) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(ang) * 6, ey + Math.sin(ang) * 6);
        ctx.lineTo(ex + Math.cos(ang) * 14, ey + Math.sin(ang) * 14);
        ctx.stroke();
      }

      // Pupil + dual specular catchlights
      ctx.fillStyle = '#070709';
      ctx.beginPath();
      ctx.arc(ex, ey, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(ex - 5.2, ey - 5.0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(210,235,255,0.68)';
      ctx.beginPath();
      ctx.arc(ex + 4.8, ey + 4.0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Upper lash line + subtle lower tearline highlight
      ctx.strokeStyle = '#140c09';
      ctx.lineWidth = isFemale ? 6.8 : 5.6;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 33, isFemale ? 19.5 : 17.5, s * -0.055, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 224, 200, 0.34)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 31, 16, s * -0.055, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
    }

    // Sculpted nose bridge highlight, side contours, rounded tip & soft nostrils
    const noseGrad = ctx.createLinearGradient(224, 216, 288, 216);
    noseGrad.addColorStop(0, 'rgba(62,34,18,0.38)');
    noseGrad.addColorStop(0.45, 'rgba(255,232,210,0.28)');
    noseGrad.addColorStop(0.55, 'rgba(255,232,210,0.20)');
    noseGrad.addColorStop(1, 'rgba(62,34,18,0.38)');
    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.moveTo(228, 212);
    ctx.lineTo(284, 212);
    ctx.lineTo(294, 304);
    ctx.lineTo(218, 304);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,232,214,0.34)';
    ctx.beginPath();
    ctx.ellipse(256, 290, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(28, 14, 9, 0.72)';
      ctx.beginPath();
      ctx.ellipse(256 + s * 20, 306, 10.5, 5.8, s * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sculpted philtrum + realistic matte lips + subtle chin highlight
    ctx.fillStyle = 'rgba(62, 32, 18, 0.18)';
    ctx.fillRect(247, 314, 18, 34);
    ctx.fillStyle = isFemale ? '#b55650' : '#945646';
    ctx.beginPath();
    ctx.moveTo(208, 360);
    ctx.quadraticCurveTo(238, 345, 256, 352);
    ctx.quadraticCurveTo(274, 345, 304, 360);
    ctx.quadraticCurveTo(256, 386, 208, 360);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 12, 9, 0.72)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(208, 360);
    ctx.quadraticCurveTo(256, 367, 304, 360);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 224, 212, 0.22)';
    ctx.beginPath();
    ctx.ellipse(256, 369, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 228, 204, 0.20)';
    ctx.beginPath();
    ctx.ellipse(256, 412, 28, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  cachedRealisticFaceTex[key] = tex;
  return tex;
}

const cachedHeadSkinTex: Record<string, THREE.CanvasTexture> = {};
let cachedBuzzHairTex: THREE.CanvasTexture | null = null;
let cachedEyeBallTex: THREE.CanvasTexture | null = null;

function deformCraniumPoint(nx: number, ny: number, nz: number, baseR: number): [number, number, number] {
  // Natural athletic human head ratio (0.82 width : 1.16 height — zero fat balloon cheeks!)
  let x = nx * baseR * 0.82;
  let y = ny * baseR * 1.16;
  let z = nz * baseR * 0.96;
  if (nz < 0) z *= 1.06;

  if (ny < -0.10) {
    const jawT = Math.min(1, (-ny - 0.10) / 0.90);
    if (nz > -0.12) {
      // Clean angular masculine jawline tapering smoothly to a defined chin
      const jawCorner = Math.exp(-Math.pow((Math.abs(nx) - 0.64) / 0.22, 2));
      const jawCurve = Math.sin(Math.min(1, jawT * 1.15) * Math.PI * 0.72);
      x *= 1.0 - Math.pow(jawT, 1.48) * 0.28 + jawCorner * jawCurve * 0.08;
      z += jawT * Math.max(0, nz) * 0.010;
    } else {
      x *= 1.0 - jawT * 0.26;
    }
    const chinBump = Math.exp(-Math.pow(nx / 0.30, 2) - Math.pow((ny + 0.80) / 0.16, 2));
    if (nz > 0.20) z += chinBump * 0.011;
  }

  if (nz > 0.20) {
    // Subtle anatomical brow ridge, eye sockets, nose & lips (keeps painted portrait normals clean!)
    const brow = Math.exp(-Math.pow((ny - 0.23) / 0.10, 2)) * Math.exp(-Math.pow(nx / 0.66, 2));
    z += brow * 0.0075;
    for (const s of [-1, 1]) {
      const socket = Math.exp(-Math.pow((nx - s * 0.33) / 0.18, 2) - Math.pow((ny - 0.07) / 0.12, 2));
      z -= socket * 0.0072;
      const cheek = Math.exp(-Math.pow((nx - s * 0.50) / 0.20, 2) - Math.pow((ny + 0.12) / 0.15, 2));
      z += cheek * 0.0052;
      x += s * cheek * 0.0022;
    }
    // Crisp 3D human nasal bridge + projecting nose tip for authentic side & 3/4 profile
    const bridge = Math.exp(-Math.pow(nx / 0.11, 2) - Math.pow((ny - 0.02) / 0.24, 2));
    const tip = Math.exp(-Math.pow(nx / 0.14, 2) - Math.pow((ny + 0.19) / 0.12, 2));
    const nostrils = Math.exp(-Math.pow((Math.abs(nx) - 0.11) / 0.06, 2) - Math.pow((ny + 0.24) / 0.06, 2));
    z += bridge * 0.0125 + tip * 0.0115 + nostrils * 0.0032;
    // Natural subtle lip projection
    const upperLip = Math.exp(-Math.pow(nx / 0.24, 2) - Math.pow((ny + 0.41) / 0.08, 2));
    const lowerLip = Math.exp(-Math.pow(nx / 0.20, 2) - Math.pow((ny + 0.51) / 0.08, 2));
    z += upperLip * 0.0052 + lowerLip * 0.0058;
    const chinCrease = Math.exp(-Math.pow(nx / 0.26, 2) - Math.pow((ny + 0.63) / 0.06, 2));
    z -= chinCrease * 0.0028;
    const fore = Math.exp(-Math.pow(nx / 0.54, 2) - Math.pow((ny - 0.50) / 0.22, 2));
    z += fore * 0.0028;
  }

  if (ny > 0.12 && ny < 0.65 && Math.abs(nx) > 0.52) {
    x *= 0.95;
  }
  return [x, y, z];
}

function buildOperatorHairShellGeometry(style: 'buzz' | 'swept' | 'ponytail' | 'bob' = 'swept'): THREE.BufferGeometry {
  // Continuous skull-hugging sculpted hairstyle supporting buzz-cut, swept-back male, sleek ponytail, and wavy bob
  const segU = 56;
  const segV = 36;
  const baseR = 0.098;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const isBuzz = style === 'buzz';
  const isFem = style === 'ponytail' || style === 'bob';

  const hairSignedDist = (nx: number, ny: number, nz: number): number => {
    const ax = Math.abs(nx);
    // Natural realistic forehead hairline with subtle side-part dip matching reference portrait
    let minY = isBuzz
      ? 0.45 - 0.042 * Math.pow(ax, 1.8)
      : isFem
      ? 0.50 - 0.04 * Math.exp(-Math.pow(ax / 0.45, 2))
      : 0.375 - 0.026 * Math.exp(-Math.pow((nx + 0.22) / 0.34, 2)) + 0.018 * Math.exp(-Math.pow((nx - 0.26) / 0.24, 2));
    // Temple corners & neat tapered sideburns framing face cleanly in front of ears
    if (nz < 0.62 && nz > -0.20) {
      const sideT = 1.0 - THREE.MathUtils.smoothstep(nz, 0.06, 0.62);
      const earArch = Math.exp(-Math.pow((nz + 0.05) / 0.14, 2)) * (isBuzz ? 0.15 : 0.16);
      const sideLine = THREE.MathUtils.lerp(isBuzz ? 0.45 : 0.375, isBuzz ? -0.02 : -0.10, sideT) + earArch;
      minY = Math.min(minY, sideLine);
    }
    // Full rounded back of skull down to nape behind ears
    if (nz <= -0.08) {
      const backT = 1.0 - THREE.MathUtils.smoothstep(nz, -0.58, -0.08);
      const napeY = THREE.MathUtils.lerp(0.14, isBuzz ? -0.44 : -0.56, backT);
      minY = Math.min(minY, napeY);
    }
    if (nz < 0.04 && nz > -0.28 && ax > 0.56) {
      const behindEarT = 1.0 - THREE.MathUtils.smoothstep(nz, -0.26, 0.04);
      minY = Math.min(minY, THREE.MathUtils.lerp(0.20, -0.34, behindEarT));
    }
    return ny - minY;
  };

  const vertInHair = new Uint8Array((segV + 1) * (segU + 1));

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const theta = v * Math.PI * 0.78;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = u * Math.PI * 2;
      const nx = sinT * Math.sin(phi);
      const ny = cosT;
      const nz = sinT * Math.cos(phi);

      const d = hairSignedDist(nx, ny, nz);
      vertInHair[iv * (segU + 1) + iu] = d > -0.02 ? 1 : 0;
      const [bx, by, bz] = deformCraniumPoint(nx, ny, nz, baseR);

      const edgeT = THREE.MathUtils.smoothstep(d, -0.04, 0.14);
      let offset: number;
      if (isBuzz) {
        // Ultra-tight clipped military buzz-cut hugging skull (2–3mm thickness)
        offset = (d < 0 ? -0.0006 : 0.0028 + (ny > 0.35 ? 0.0012 : 0.0)) * edgeT - (1 - edgeT) * 0.0012;
      } else {
        // Sleek sculpted side-parted swept-back volume built directly into continuous shell (no lumpy tubes!)
        const crownSweep =
          ny > 0.22
            ? (style === 'ponytail'
                ? 0.007
                : 0.011 +
                  0.016 * Math.exp(-Math.pow((nx - 0.10) / 0.56, 2) - Math.pow((nz - 0.22) / 0.52, 2)) +
                  0.008 * Math.exp(-Math.pow((nx + 0.36) / 0.30, 2) - Math.pow((nz - 0.12) / 0.42, 2))) *
              THREE.MathUtils.smoothstep(ny, 0.22, 0.80)
            : 0.004;
        const partGroove =
          style === 'swept' && ny > 0.34 && nz > 0.0
            ? -0.0055 * Math.exp(-Math.pow((nx + 0.28) / 0.09, 2)) * THREE.MathUtils.smoothstep(nz, 0.0, 0.48)
            : 0;
        const waves = 0.0014 * Math.sin(nx * 26.0 + nz * 10.0) * THREE.MathUtils.smoothstep(ny, 0.28, 0.88);
        offset = (d < 0 ? -0.0008 : 0.0045 + crownSweep + partGroove + waves) * edgeT - (1 - edgeT) * 0.0018;
      }

      const len = Math.hypot(bx, by, bz) || 1;
      const ox = bx + (bx / len) * offset;
      const oy = by + (by / len) * offset;
      const oz = bz + (bz / len) * offset;

      positions.push(ox, oy, oz);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const dIdx = c + 1;
      if (vertInHair[a] || vertInHair[b] || vertInHair[c] || vertInHair[dIdx]) {
        indices.push(a, c, b);
        indices.push(b, c, dIdx);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function seededRand(initialSeed: number): () => number {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function getSoldierHeadSkinTexture(isFemale: boolean): THREE.CanvasTexture {
  const key = isFemale ? 'female' : 'male';
  if (cachedHeadSkinTex[key]) return cachedHeadSkinTex[key];
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(isFemale ? 2029 : 4177);

  // Warm realistic human skin base wrapping full sphere UV (u=0.25/0.5 front?)
  // On SphereGeometry rotated Y by -PI/2 so phi=0 faces +Z, u=0.5 faces +Z!
  const baseGrad = ctx.createLinearGradient(0, 0, 0, S);
  baseGrad.addColorStop(0, '#e5bfa4');
  baseGrad.addColorStop(0.32, isFemale ? '#f0ccb2' : '#ebc4a8');
  baseGrad.addColorStop(0.58, isFemale ? '#e6bfa2' : '#dfb394');
  baseGrad.addColorStop(0.85, '#c99b7b');
  baseGrad.addColorStop(1, '#aa7d5f');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // Subtle pore & skin micro-grain across entire head
  for (let i = 0; i < 3600; i++) {
    const px = rand() * S;
    const py = rand() * S;
    const dark = rand() > 0.48;
    ctx.fillStyle = dark ? 'rgba(84,46,26,0.048)' : 'rgba(255,240,224,0.065)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Soft cheekbone warmth & forehead/nose bridge highlights around u=0.5 (x=256)
  for (const s of [-1, 1]) {
    const cheek = ctx.createRadialGradient(256 + s * 46, 272, 6, 256 + s * 46, 272, 48);
    cheek.addColorStop(0, isFemale ? 'rgba(218,112,102,0.22)' : 'rgba(196,112,92,0.16)');
    cheek.addColorStop(1, 'rgba(196,112,92,0)');
    ctx.fillStyle = cheek;
    ctx.fillRect(0, 0, S, S);

    // Subtle eye socket shadow depth
    const sock = ctx.createRadialGradient(256 + s * 28, 232, 4, 256 + s * 28, 232, 24);
    sock.addColorStop(0, 'rgba(64,34,20,0.24)');
    sock.addColorStop(1, 'rgba(64,34,20,0)');
    ctx.fillStyle = sock;
    ctx.fillRect(200, 196, 112, 74);
  }

  const fore = ctx.createRadialGradient(256, 186, 8, 256, 186, 64);
  fore.addColorStop(0, 'rgba(255,242,228,0.32)');
  fore.addColorStop(1, 'rgba(255,242,228,0)');
  ctx.fillStyle = fore;
  ctx.fillRect(150, 118, 212, 130);

  // Realistic short military beard stubble & jaw shadow (male soldier matching reference #2)
  if (!isFemale) {
    const jawShade = ctx.createRadialGradient(256, 336, 18, 256, 336, 98);
    jawShade.addColorStop(0, 'rgba(46,36,30,0.30)');
    jawShade.addColorStop(0.65, 'rgba(48,36,30,0.16)');
    jawShade.addColorStop(1, 'rgba(48,36,30,0)');
    ctx.fillStyle = jawShade;
    ctx.fillRect(140, 268, 232, 148);

    ctx.fillStyle = 'rgba(34,26,21,0.30)';
    for (let i = 0; i < 2800; i++) {
      const px = 178 + rand() * 156;
      const py = 286 + rand() * 98;
      const dx = (px - 256) / 74;
      const dy = (py - 332) / 56;
      if (dx * dx + dy * dy < 1.0 && !(py > 296 && py < 316 && Math.abs(px - 256) < 22)) {
        ctx.fillRect(px, py, 1.1, 2.2);
      }
    }
    ctx.fillStyle = 'rgba(34,25,20,0.36)';
    for (let i = 0; i < 280; i++) {
      const px = 228 + rand() * 56;
      const py = 286 + rand() * 11;
      ctx.fillRect(px, py, 1.1, 2.0);
    }
  }

  // Natural military hairline shadow right above the forehead (no high balding gap)
  const scalpGrad = ctx.createLinearGradient(0, 0, 0, 152);
  scalpGrad.addColorStop(0, 'rgba(42,32,26,0.92)');
  scalpGrad.addColorStop(0.68, 'rgba(54,41,33,0.62)');
  scalpGrad.addColorStop(1, 'rgba(54,41,33,0)');
  ctx.fillStyle = scalpGrad;
  ctx.fillRect(0, 0, S, 152);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  cachedHeadSkinTex[key] = tex;
  return tex;
}

function getSoldierBuzzHairTexture(): THREE.CanvasTexture {
  if (cachedBuzzHairTex) return cachedBuzzHairTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(8831);
  ctx.fillStyle = '#3b2d24';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = 32 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v + 12},${v + 2},${Math.max(12, v - 6)})`;
    ctx.fillRect(x, y, 1.4, 2.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.shared = true;
  cachedBuzzHairTex = tex;
  return tex;
}

function getSoldierEyeballTexture(): THREE.CanvasTexture {
  if (cachedEyeBallTex) return cachedEyeBallTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ece6de';
  ctx.fillRect(0, 0, S, S);
  // Subtle sclera shading around iris
  const cx = 128;
  const cy = 128;
  const iris = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
  iris.addColorStop(0, '#090605');
  iris.addColorStop(0.32, '#090605');
  iris.addColorStop(0.38, '#5f3b22');
  iris.addColorStop(0.76, '#382012');
  iris.addColorStop(1, '#150c07');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,118,74,0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
    ctx.lineTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(cx - 16, cy - 16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(215,235,255,0.68)';
  ctx.beginPath();
  ctx.arc(cx + 15, cy + 12, 5.5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedEyeBallTex = tex;
  return tex;
}

function buildSculptedCraniumGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.098, 40, 32);
  // Rotate so UV u=0.5 faces +Z (front of face!)
  geo.rotateY(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / 0.098;
    const ny = pos.getY(i) / 0.098;
    const nz = pos.getZ(i) / 0.098;
    const [x, y, z] = deformCraniumPoint(nx, ny, nz, 0.098);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createRealisticSoldierHeadGroup(castShadow: boolean): {
  group: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  neckMat: THREE.MeshStandardMaterial;
  materials: THREE.Material[];
  setArchetype: (creatureId: CreatureId, xsuitId?: string) => void;
} {
  const group = new THREE.Group();
  group.userData.skipStyleOverride = true;
  const poreTex = getNeutralPoreSkinTexture();
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xc59a7b,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.86,
    metalness: 0.0,
    bumpScale: 0.0018,
    sheen: 0.0,
    envMapIntensity: 0.12,
  });
  const plainSkinMat = new THREE.MeshPhysicalMaterial({
    color: 0xbc9172,
    map: poreTex,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.0,
    envMapIntensity: 0.12,
  });
  const neckMat = new THREE.MeshPhysicalMaterial({
    color: 0xb18769,
    map: poreTex,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.0,
    envMapIntensity: 0.12,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x9e6c5e,
    emissive: 0x1c100c,
    emissiveIntensity: 0.04,
    roughness: 0.64,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });
  const buzzHairTex = getBuzzCutCapTexture();
  const hairMat = new THREE.MeshStandardMaterial({
    map: buzzHairTex,
    color: 0x4b382b,
    emissive: 0x090706,
    emissiveIntensity: 0.02,
    roughness: 0.80,
    metalness: 0.04,
    envMapIntensity: 0.36,
    side: THREE.DoubleSide,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: 0x2a1f18,
    roughness: 0.90,
    metalness: 0.0,
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: getSoldierEyeballTexture(),
    color: 0xffffff,
    emissive: 0x4b423c,
    emissiveIntensity: 0.20,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.35,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x2f353b,
    emissive: 0x0d0f12,
    emissiveIntensity: 0.04,
    roughness: 0.58,
    metalness: 0.28,
    envMapIntensity: 0.58,
  });
  const collarTrimMat = new THREE.MeshStandardMaterial({
    color: 0x566048,
    roughness: 0.62,
    metalness: 0.16,
    envMapIntensity: 0.48,
  });

  // 1. Single continuous opaque sculpted 3D human head (NO separate floating oval face sticker!)
  const cranium = new THREE.Mesh(buildSculptedCraniumGeometry(), skinMat);
  cranium.position.set(0, 0.095, 0.0);
  cranium.castShadow = castShadow;
  cranium.receiveShadow = true;
  group.add(cranium);

  // Fallback geometric facial features (only shown while the 360° head skin map decodes)
  const fallbackFaceFeatures = new THREE.Group();
  fallbackFaceFeatures.visible = true;
  group.add(fallbackFaceFeatures);

  // 2. Per-archetype sculpted 3D hairstyles (tight military buzz-cut, layered swept male, sleek ponytail, wavy bob)
  const hairBuzz = new THREE.Mesh(buildOperatorHairShellGeometry('buzz'), hairMat);
  hairBuzz.position.set(0, 0.095, 0.0);
  hairBuzz.castShadow = castShadow;
  hairBuzz.receiveShadow = true;

  const hairSwept = new THREE.Group();
  const hairSweptShell = new THREE.Mesh(buildOperatorHairShellGeometry('swept'), hairMat);
  hairSweptShell.position.set(0, 0.095, 0.0);
  hairSweptShell.castShadow = castShadow;
  hairSweptShell.receiveShadow = true;
  hairSwept.add(hairSweptShell);
  // Subtle sculpted low-profile front sweep wave (replaces bulky floating tube worms)
  const frontCrest = new THREE.Mesh(new THREE.SphereGeometry(0.068, 22, 16), hairMat);
  frontCrest.position.set(0.012, 0.186, 0.022);
  frontCrest.scale.set(1.06, 0.44, 0.96);
  frontCrest.rotation.set(-0.22, -0.08, -0.16);
  frontCrest.castShadow = castShadow;
  frontCrest.receiveShadow = true;
  hairSwept.add(frontCrest);
  hairSwept.visible = false;

  const hairPonytailGrp = new THREE.Group();
  const hairPonyCap = new THREE.Mesh(buildOperatorHairShellGeometry('ponytail'), hairMat);
  hairPonyCap.position.set(0, 0.095, 0.0);
  const ponyTailTie = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 16), collarMat);
  ponyTailTie.position.set(0, 0.095, -0.105);
  ponyTailTie.rotation.x = 0.25;
  const ponyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.095, -0.106),
    new THREE.Vector3(0, 0.055, -0.132),
    new THREE.Vector3(0, -0.025, -0.138),
    new THREE.Vector3(0, -0.105, -0.125),
  ]);
  const ponyTube = new THREE.Mesh(new THREE.TubeGeometry(ponyCurve, 14, 0.024, 10, false), hairMat);
  hairPonytailGrp.add(hairPonyCap, ponyTailTie, ponyTube);
  hairPonytailGrp.visible = false;

  const hairBobGrp = new THREE.Group();
  const hairBobCap = new THREE.Mesh(buildOperatorHairShellGeometry('bob'), hairMat);
  hairBobCap.position.set(0, 0.095, 0.0);
  hairBobGrp.add(hairBobCap);
  for (const s of [-1, 1]) {
    const bobSide = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 14), hairMat);
    bobSide.position.set(s * 0.088, 0.068, -0.012);
    bobSide.scale.set(0.56, 1.85, 1.48);
    bobSide.rotation.z = s * -0.12;
    hairBobGrp.add(bobSide);
  }
  const bobBack = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), hairMat);
  bobBack.position.set(0, 0.058, -0.078);
  bobBack.scale.set(1.24, 1.32, 0.72);
  hairBobGrp.add(bobBack);
  hairBobGrp.visible = false;

  group.add(hairBuzz, hairSwept, hairPonytailGrp, hairBobGrp);

  // 3. Fallback geometric facial features (only visible while portrait PBR texture decodes)
  const noseBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0118, 0.046, 10), plainSkinMat);
  noseBridge.position.set(0, 0.092, 0.096);
  noseBridge.rotation.x = -0.22;
  noseBridge.scale.set(0.92, 1.0, 1.22);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0132, 14, 12), plainSkinMat);
  noseTip.position.set(0, 0.074, 0.105);
  noseTip.scale.set(1.08, 0.80, 0.98);
  fallbackFaceFeatures.add(noseBridge, noseTip);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), plainSkinMat);
    wing.position.set(s * 0.0125, 0.071, 0.097);
    wing.scale.set(0.92, 0.68, 0.88);
    fallbackFaceFeatures.add(wing);
  }

  const eyeGeo = new THREE.SphereGeometry(0.0125, 16, 12);
  eyeGeo.rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(s * 0.032, 0.108, 0.080);
    eye.rotation.y = s * -0.05;
    const upperLid = new THREE.Mesh(new THREE.TorusGeometry(0.0132, 0.0042, 6, 14, Math.PI), plainSkinMat);
    upperLid.position.set(s * 0.032, 0.111, 0.083);
    upperLid.rotation.set(0.24, s * -0.05, s * 0.06);
    const lashLine = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.0032, 0.006), browMat);
    lashLine.position.set(s * 0.032, 0.113, 0.089);
    lashLine.rotation.z = s * -0.06;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0082, 0.012), browMat);
    brow.position.set(s * 0.032, 0.121, 0.092);
    brow.rotation.set(0.10, s * -0.16, s * -0.09);
    fallbackFaceFeatures.add(eye, upperLid, lashLine, brow);
  }

  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.026, 6, 10), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.048, 0.089);
  upperLip.scale.set(1.0, 1.0, 0.42);
  const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0022, 0.006), browMat);
  mouthLine.position.set(0, 0.0445, 0.090);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.024, 6, 10), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, 0.041, 0.0885);
  lowerLip.scale.set(1.0, 1.0, 0.48);
  fallbackFaceFeatures.add(upperLip, mouthLine, lowerLip);

  // 4. Sculpted 3D Ears neatly tucked beside slimmer cheekbones (clearly visible human silhouette!)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 12, 10), plainSkinMat);
    ear.position.set(s * 0.077, 0.094, -0.008);
    ear.scale.set(0.36, 1.28, 0.78);
    ear.rotation.z = s * -0.10;
    ear.rotation.y = s * -0.16;
    const earRim = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0034, 6, 12, Math.PI * 1.35), plainSkinMat);
    earRim.position.set(s * 0.080, 0.095, -0.009);
    earRim.rotation.y = s * (Math.PI * 0.44);
    earRim.rotation.z = -0.32;
    group.add(ear, earRim);
  }

  // 5. Anatomical Flared Neck + Trapezius Blend + Flush Tactical Collar (no straight robotic pipe!)
  const neckProfile = [
    new THREE.Vector2(0.056, 0.068),
    new THREE.Vector2(0.054, 0.036),
    new THREE.Vector2(0.056, 0.006),
    new THREE.Vector2(0.064, -0.022),
    new THREE.Vector2(0.082, -0.050),
    new THREE.Vector2(0.102, -0.072),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 26), neckMat);
  neck.position.set(0, -0.012, -0.008);
  neck.scale.set(1.06, 1.0, 0.94);
  neck.castShadow = castShadow;
  neck.receiveShadow = true;
  const collarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.124, 0.064, 26), collarMat);
  collarBase.position.set(0, -0.068, -0.010);
  collarBase.castShadow = castShadow;
  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.081, 0.0085, 8, 28), collarTrimMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.set(0, -0.038, -0.010);
  group.add(neck, collarBase, collarRim);

  let activeFaceKey: FaceArchetypeKey | null = null;
  const applyFaceMaps = (maps: ReturnType<typeof getArchetypeFacePbrMaps>) => {
    // Baked 360° opaque head texture goes DIRECTLY onto cranium with roughness=1.0
    // so the roughnessMap drives true physical matte skin without any glossy sticker mismatch!
    skinMat.color.setHex(0xffffff);
    skinMat.map = maps.map;
    skinMat.bumpMap = maps.bumpMap;
    skinMat.roughnessMap = maps.roughnessMap;
    skinMat.roughness = 1.0;
    skinMat.needsUpdate = true;
    fallbackFaceFeatures.visible = false;
    plainSkinMat.color.setHex(maps.edgeSkinHex).multiplyScalar(0.98);
    neckMat.color.setHex(maps.edgeSkinHex).multiplyScalar(0.93);
  };

  const setArchetype = (creatureId: CreatureId, xsuitId?: string) => {
    const faceKey = getArchetypeFaceKey(creatureId, xsuitId);
    const spec = CREATURE_CATALOG.find((c) => c.id === creatureId) ?? CREATURE_CATALOG[0];
    const buzz = isBuzzCutArchetype(creatureId) && xsuitId !== 'xsuit_verdant';
    const isFemale = Boolean(spec.isFemale || spec.gender === 'woman' || spec.gender === 'girl' || faceKey === 'sara' || faceKey === 'emilia' || faceKey === 'verdant');
    const useBob = isFemale && (spec.hairStyle === 'wavy_bob' || faceKey === 'emilia');
    const usePony = isFemale && !useBob;

    hairBuzz.visible = buzz;
    hairSwept.visible = !buzz && !isFemale;
    hairPonytailGrp.visible = usePony;
    hairBobGrp.visible = useBob;

    // Authentic natural hair tints matching each photorealistic portrait
    const hairColorHex =
      faceKey === 'verdant'
        ? 0x162d20
        : faceKey === 'victor'
        ? 0x181615
        : faceKey === 'carlo'
        ? 0x221b17
        : faceKey === 'sara'
        ? 0x1f1916
        : faceKey === 'emilia'
        ? spec.hairHex ?? 0x4c3c31
        : 0x1c1714;
    hairMat.color.setHex(hairColorHex);
    hairMat.map = buzz ? buzzHairTex : getStrandHairTexture();
    hairMat.roughness = buzz ? 0.86 : 0.56;
    hairMat.metalness = buzz ? 0.02 : 0.04;
    hairMat.envMapIntensity = buzz ? 0.24 : 0.34;
    hairMat.needsUpdate = true;

    if (activeFaceKey !== faceKey) {
      activeFaceKey = faceKey;
      const maps = getArchetypeFacePbrMaps(faceKey, (readyMaps) => {
        if (activeFaceKey !== faceKey) return;
        applyFaceMaps(readyMaps);
      });
      if (maps.ready) {
        applyFaceMaps(maps);
      } else {
        skinMat.map = null;
        skinMat.bumpMap = null;
        skinMat.roughnessMap = null;
        skinMat.roughness = 0.74;
        skinMat.color.setHex(maps.edgeSkinHex);
        skinMat.needsUpdate = true;
        fallbackFaceFeatures.visible = true;
        plainSkinMat.color.setHex(maps.edgeSkinHex).multiplyScalar(0.98);
        neckMat.color.setHex(maps.edgeSkinHex).multiplyScalar(0.93);
      }
    }
  };

  // Pre-seed default 2018 BGMI base operator (Victor)
  setArchetype('commando');

  const materials = [skinMat, plainSkinMat, neckMat, lipMat, hairMat, browMat, eyeMat, collarMat, collarTrimMat];
  for (const m of materials) m.userData.skipStyleOverride = true;
  return {
    group,
    skinMat,
    hairMat,
    neckMat,
    materials,
    setArchetype,
  };
}

function createGlbCosmeticRig(castShadow: boolean): GlbCosmeticRig {
  const headMount = new THREE.Group();
  headMount.userData.skipStyleOverride = true;
  const spineMount = new THREE.Group();
  spineMount.userData.skipStyleOverride = true;
  const pbrMaps = getSharedArmorPbrMaps();

  const crownGoldMat = new THREE.MeshStandardMaterial({
    color: 0xa67c2a,
    emissive: 0x5c2b0a,
    emissiveIntensity: 0.06,
    roughness: 0.32,
    metalness: 0.88,
    bumpMap: pbrMaps.brushedBump,
    bumpScale: 0.011,
    envMapIntensity: 0.72,
  });
  const topiBandMat = new THREE.MeshStandardMaterial({
    map: pbrMaps.pahadiBandMap,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04,
  });
  const topiCrownMat = new THREE.MeshStandardMaterial({
    color: 0x2a3340,
    roughness: 0.90,
    metalness: 0.04,
    bumpMap: pbrMaps.carbonBump,
    bumpScale: 0.006,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x161f2e,
    emissive: 0x0a0f1c,
    emissiveIntensity: 0.03,
    roughness: 0.46,
    metalness: 0.58,
    bumpMap: pbrMaps.carbonBump,
    bumpScale: 0.018,
    roughnessMap: pbrMaps.carbonRoughness,
    envMapIntensity: 0.52,
  });
  const armorTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9e7122,
    emissive: 0x5e3406,
    emissiveIntensity: 0.08,
    roughness: 0.36,
    metalness: 0.72,
    bumpMap: pbrMaps.brushedBump,
    bumpScale: 0.010,
    envMapIntensity: 0.56,
    side: THREE.DoubleSide,
  });
  const wingEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xb08230,
    emissive: 0x6e320a,
    emissiveIntensity: 0.10,
    roughness: 0.34,
    metalness: 0.66,
    bumpMap: pbrMaps.brushedBump,
    bumpScale: 0.009,
    envMapIntensity: 0.62,
    side: THREE.DoubleSide,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    map: pbrMaps.flameMantleMap,
    color: 0xffffff,
    emissive: 0xb8380b,
    emissiveMap: pbrMaps.flameMantleMap,
    emissiveIntensity: 0.28,
    roughness: 0.48,
    metalness: 0.08,
    envMapIntensity: 0.38,
    side: THREE.DoubleSide,
  });
  const flameBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x7c531e,
    emissive: 0x421c06,
    emissiveIntensity: 0.08,
    roughness: 0.38,
    metalness: 0.68,
    bumpMap: pbrMaps.brushedBump,
    bumpScale: 0.014,
    envMapIntensity: 0.52,
    side: THREE.DoubleSide,
  });
  const facePhotoMat = new THREE.MeshBasicMaterial({
    color: 0xc9a589,
    transparent: true,
    alphaTest: 0.14,
  });

  // 1. Refined Metallic Filigree Halo Crown (sleek, razor-tapered rays — not toy cones!)
  const haloCrownGrp = new THREE.Group();
  const haloRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.0065, 10, 48), crownGoldMat);
  haloRingOuter.position.set(0, 0.12, -0.115);
  const haloRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.0038, 8, 36), wingEdgeMat);
  haloRingInner.position.set(0, 0.12, -0.115);
  haloCrownGrp.add(haloRingOuter, haloRingInner);
  const rayGeo = buildFeatherVaneGeometry(0.085, 0.012);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const ray = new THREE.Mesh(rayGeo, isMajor ? crownGoldMat : wingEdgeMat);
    ray.position.set(Math.cos(a) * 0.215, 0.12 + Math.sin(a) * 0.215, -0.115);
    ray.rotation.z = a;
    ray.scale.set(isMajor ? 1.28 : 0.76, isMajor ? 1.15 : 0.78, 1);
    haloCrownGrp.add(ray);
  }

  // 1b. Forged-Bronze Jagged Solar Sunburst Crown (Ignis X-Suit signature crown!)
  const sunburstCrownGrp = new THREE.Group();
  const sunArc = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.011, 10, 32, Math.PI * 1.12), flameBronzeMat);
  sunArc.position.set(0, 0.12, -0.095);
  sunArc.rotation.z = -0.18;
  sunburstCrownGrp.add(sunArc);
  const sunRayGeo = buildFeatherVaneGeometry(0.135, 0.022);
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const ang = THREE.MathUtils.lerp(0.12, Math.PI - 0.12, u);
    const isTall = i % 2 === 0;
    const spike = new THREE.Mesh(sunRayGeo, i === 4 ? crownGoldMat : flameBronzeMat);
    spike.position.set(Math.cos(ang) * 0.155, 0.12 + Math.sin(ang) * 0.155, -0.095);
    spike.rotation.z = ang + Math.sin(i * 1.7) * 0.14;
    spike.scale.set(isTall ? 1.22 : 0.86, isTall ? 1.12 : 0.82, 1.2);
    sunburstCrownGrp.add(spike);
  }
  sunburstCrownGrp.visible = false;

  // 2. Sculpted Himachali Pahadi Topi (authentic woven band + rounded wool crown)
  const pahadiCrownGrp = new THREE.Group();
  const topiCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.114, 0.072, 28), topiCrownMat);
  topiCrown.position.set(0, 0.112, -0.004);
  const topiBand = new THREE.Mesh(new THREE.CylinderGeometry(0.1155, 0.1175, 0.044, 28, 1, true), topiBandMat);
  topiBand.position.set(0, 0.104, -0.004);
  const topiRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.009, 8, 28), crownGoldMat);
  topiRim.rotation.x = Math.PI / 2;
  topiRim.position.set(0, 0.082, -0.004);
  const topiLip = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.007, 8, 28), topiCrownMat);
  topiLip.rotation.x = Math.PI / 2;
  topiLip.position.set(0, 0.146, -0.004);
  pahadiCrownGrp.add(topiCrown, topiBand, topiRim, topiLip);

  // 3. Sculpted 3D Realistic Human Military Head (for player, squadmates & enemy bots!)
  const sculptedHead = createRealisticSoldierHeadGroup(castShadow);
  const faceGroup = new THREE.Group();
  const faceGeo = new THREE.SphereGeometry(0.072, 24, 20, -Math.PI * 0.46, Math.PI * 0.92, Math.PI * 0.14, Math.PI * 0.72);
  faceGeo.rotateY(Math.PI / 2);
  const facePhotoDisc = new THREE.Mesh(faceGeo, facePhotoMat);
  facePhotoDisc.scale.set(0.86, 0.98, 0.56);
  facePhotoDisc.position.set(0, 0.095, 0.088);
  facePhotoDisc.castShadow = false;
  facePhotoDisc.receiveShadow = false;
  facePhotoDisc.renderOrder = 2;
  facePhotoDisc.visible = false;
  faceGroup.add(facePhotoDisc);
  headMount.add(haloCrownGrp, sunburstCrownGrp, pahadiCrownGrp, sculptedHead.group, faceGroup);

  // 4. Sculpted X-Suit Armor Plates, Gold Wing-Brooch Chest Filigree & Swept Beveled Feathered Wings
  const xSuitGroup = new THREE.Group();
  const crestGeo = buildChestCrestGeometry();
  const chestFrame = new THREE.Mesh(crestGeo, armorMat);
  chestFrame.position.set(0, 0.175, 0.128);
  const chestInlay = new THREE.Mesh(crestGeo, wingEdgeMat);
  chestInlay.position.set(0, 0.175, 0.135);
  chestInlay.scale.set(0.56, 0.56, 0.8);
  // Twin sculpted winged gold chest filigree brooches framing the sternum medallion
  const chestWingGeo = buildFeatherVaneGeometry(0.135, 0.032);
  const chestWingL = new THREE.Mesh(chestWingGeo, armorTrimMat);
  chestWingL.position.set(-0.025, 0.195, 0.126);
  chestWingL.rotation.set(0.1, 0.34, 0.52);
  chestWingL.scale.x = -1;
  const chestWingR = new THREE.Mesh(chestWingGeo, armorTrimMat);
  chestWingR.position.set(0.025, 0.195, 0.126);
  chestWingR.rotation.set(0.1, -0.34, -0.52);
  const chestBrooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 1), crownGoldMat);
  chestBrooch.position.set(0, 0.212, 0.136);
  chestBrooch.scale.set(1.0, 1.25, 0.65);
  const collarArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.138, 0.011, 8, 24, Math.PI * 1.15),
    armorTrimMat
  );
  collarArc.rotation.x = Math.PI * 0.42;
  collarArc.rotation.z = Math.PI * 0.92;
  collarArc.position.set(0, 0.258, 0.018);

  const pauldronGeo = buildSculptedPauldronGeometry();
  const pauldronL = new THREE.Mesh(pauldronGeo, armorMat);
  pauldronL.position.set(-0.205, 0.214, -0.022);
  pauldronL.rotation.set(0.04, 0.14, 0.44);
  pauldronL.scale.set(0.84, 0.78, 0.82);
  const pauldronTrimL = new THREE.Mesh(pauldronGeo, armorTrimMat);
  pauldronTrimL.position.set(-0.212, 0.224, -0.022);
  pauldronTrimL.scale.set(0.74, 0.36, 0.86);
  pauldronTrimL.rotation.set(0.04, 0.14, 0.44);

  const pauldronR = new THREE.Mesh(pauldronGeo, armorMat);
  pauldronR.position.set(0.205, 0.214, -0.022);
  pauldronR.rotation.set(0.04, -0.14, -0.44);
  pauldronR.scale.set(-0.84, 0.78, 0.82);
  const pauldronTrimR = new THREE.Mesh(pauldronGeo, armorTrimMat);
  pauldronTrimR.position.set(0.212, 0.224, -0.022);
  pauldronTrimR.scale.set(-0.74, 0.36, 0.86);
  pauldronTrimR.rotation.set(0.04, -0.14, -0.44);

  // Back spinal harness connecting wings realistically to upper torso
  const backHarness = new THREE.Mesh(crestGeo, armorMat);
  backHarness.position.set(0, 0.18, -0.125);
  backHarness.scale.set(1.45, 1.55, 1.6);

  const wingLeftPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.055, 0.20, -0.132);
  const wingRightPivot = new THREE.Group();
  wingRightPivot.position.set(0.055, 0.20, -0.132);

  // Curved primary spar along each wing root
  const sparCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.14, 0.16, -0.05),
    new THREE.Vector3(0.36, 0.24, -0.11),
    new THREE.Vector3(0.56, 0.18, -0.16),
  ]);
  const sparGeo = new THREE.TubeGeometry(sparCurve, 14, 0.011, 8, false);
  const lSpar = new THREE.Mesh(sparGeo, armorTrimMat);
  lSpar.scale.x = -1;
  const rSpar = new THREE.Mesh(sparGeo, armorTrimMat);
  wingLeftPivot.add(lSpar);
  wingRightPivot.add(rSpar);

  // Layered sculpted beveled feathers swept gracefully outward & downward
  const featherGeos = [
    buildFeatherVaneGeometry(0.58, 0.068),
    buildFeatherVaneGeometry(0.52, 0.062),
    buildFeatherVaneGeometry(0.45, 0.056),
    buildFeatherVaneGeometry(0.38, 0.050),
    buildFeatherVaneGeometry(0.31, 0.044),
    buildFeatherVaneGeometry(0.24, 0.038),
  ];
  for (let b = 0; b < featherGeos.length; b++) {
    const fGeo = featherGeos[b];
    const t = b / (featherGeos.length - 1);
    const angle = 0.42 - t * 0.92;
    const anchorX = 0.06 + (1 - t) * 0.12;
    const anchorY = 0.08 - t * 0.12;
    const anchorZ = -0.03 - t * 0.04;
    const mat = b === 0 || b === 2 ? armorTrimMat : b === 4 ? wingEdgeMat : armorMat;

    const rFeather = new THREE.Mesh(fGeo, mat);
    rFeather.position.set(anchorX, anchorY, anchorZ);
    rFeather.rotation.set(0.08, -0.26 - t * 0.12, angle);
    wingRightPivot.add(rFeather);

    const lFeather = new THREE.Mesh(fGeo, mat);
    lFeather.position.set(-anchorX, anchorY, anchorZ);
    lFeather.rotation.set(0.08, 0.26 + t * 0.12, -angle);
    lFeather.scale.x = -1;
    wingLeftPivot.add(lFeather);

    // Thin metallic glowing vane edge highlight on alternating major feathers
    if (b < 4) {
      const rAccent = new THREE.Mesh(fGeo, wingEdgeMat);
      rAccent.position.set(anchorX + 0.015, anchorY - 0.008, anchorZ + 0.008);
      rAccent.rotation.copy(rFeather.rotation);
      rAccent.scale.set(0.92, 0.24, 0.65);
      wingRightPivot.add(rAccent);

      const lAccent = new THREE.Mesh(fGeo, wingEdgeMat);
      lAccent.position.set(-anchorX - 0.015, anchorY - 0.008, anchorZ + 0.008);
      lAccent.rotation.copy(lFeather.rotation);
      lAccent.scale.set(-0.92, 0.24, 0.65);
      wingLeftPivot.add(lAccent);
    }
  }

  // Flowing sculpted Ignis flame hair/cape plumes behind shoulders & back (undulates gently!)
  const flameMantleGrp = new THREE.Group();
  const flameLocks: Array<{ mesh: THREE.Mesh; baseRotZ: number; baseRotX: number; phase: number }> = [];
  const plumeGeo = buildFeatherVaneGeometry(0.68, 0.088);
  {
    plumeGeo.computeBoundingBox();
    const bb = plumeGeo.boundingBox;
    const uv = plumeGeo.attributes.uv;
    const pos = plumeGeo.attributes.position;
    if (bb && uv && pos) {
      const spanX = Math.max(1e-4, bb.max.x - bb.min.x);
      const spanY = Math.max(1e-4, bb.max.y - bb.min.y);
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(k, (pos.getX(k) - bb.min.x) / spanX, (pos.getY(k) - bb.min.y) / spanY);
      }
      uv.needsUpdate = true;
    }
  }
  for (let i = 0; i < 10; i++) {
    const side = i < 5 ? -1 : 1;
    const idx = i % 5;
    const lock = new THREE.Mesh(plumeGeo, flameMat);
    const xPos = side * (0.04 + idx * 0.058);
    const yPos = 0.24 - idx * 0.022;
    const zPos = -0.125 - idx * 0.018;
    // Fan both sides symmetrically downward & outward behind shoulders/back
    const rotZ = -Math.PI / 2 + side * (0.14 + idx * 0.13);
    const rotX = -0.18 - idx * 0.04;
    lock.position.set(xPos, yPos, zPos);
    lock.rotation.set(rotX, side * (-0.22 - idx * 0.05), rotZ);
    lock.scale.set(0.86 + (4 - idx) * 0.09, 0.90 + idx * 0.10, 1.0);
    flameMantleGrp.add(lock);
    flameLocks.push({ mesh: lock, baseRotZ: rotZ, baseRotX: rotX, phase: i * 0.72 });
  }
  flameMantleGrp.visible = false;

  xSuitGroup.add(
    chestFrame,
    chestInlay,
    chestWingL,
    chestWingR,
    chestBrooch,
    collarArc,
    pauldronL,
    pauldronTrimL,
    pauldronR,
    pauldronTrimR,
    backHarness,
    wingLeftPivot,
    wingRightPivot,
    flameMantleGrp
  );
  spineMount.add(xSuitGroup);

  for (const grp of [headMount, spineMount]) {
    grp.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== facePhotoDisc) {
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

      crownGoldMat.color.setHex(xSpec ? xSpec.accentHex : spec.accentHex).lerp(new THREE.Color(0x523107), 0.42);
      crownGoldMat.emissive.setHex(0x000000);
      crownGoldMat.emissiveIntensity = 0.0;
      crownGoldMat.roughness = 0.30;
      crownGoldMat.metalness = 0.84;
      crownGoldMat.envMapIntensity = 0.88;

      // Fit armor plates/pauldrons/brooch cleanly onto each rig's torso below the chin
      if (archetype === 'michelle') {
        xSuitGroup.position.set(0, -0.095, -0.01);
        xSuitGroup.scale.set(0.82, 0.86, 0.86);
      } else if (archetype === 'xbot') {
        xSuitGroup.position.set(0, -0.04, 0);
        xSuitGroup.scale.set(0.92, 0.94, 0.94);
      } else {
        xSuitGroup.position.set(0, 0, 0);
        xSuitGroup.scale.set(1, 1, 1);
      }

      // Render genuine sculpted 3D human head with matched faceTextures.ts PBR face & hairstyle
      // (Michelle.glb already has her own realistic human head & hair texture!)
      const isHumanGlb = archetype === 'soldier' || archetype === 'xbot' || !archetype;
      sculptedHead.group.visible = isHumanGlb;
      if (isHumanGlb) {
        sculptedHead.setArchetype(creatureId, xSpec?.id);
      }
      if (archetype === 'soldier') {
        sculptedHead.group.position.set(0, 0.002, 0.010);
        sculptedHead.group.scale.set(0.99, 1.00, 1.00);
      } else if (archetype === 'xbot') {
        sculptedHead.group.position.set(0, 0.002, 0.008);
        sculptedHead.group.scale.set(1.00, 1.00, 1.00);
      }
      faceGroup.visible = Boolean(faceDataUrl);
      facePhotoDisc.position.set(0, 0.110, 0.078);
      facePhotoDisc.scale.set(0.86, 0.98, 0.50);

      if (faceDataUrl !== lastFaceDataUrl) {
        lastFaceDataUrl = faceDataUrl;
        if (!faceDataUrl) {
          if (activeFaceTex) {
            activeFaceTex.dispose();
            activeFaceTex = null;
          }
          facePhotoMat.map = null;
          facePhotoMat.needsUpdate = true;
          facePhotoDisc.visible = false;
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
            })
            .catch(() => {});
        }
      }

      const isIgnis = xSpec?.wingStyle === 'ignis';
      haloCrownGrp.visible = Boolean(xSpec) && !isIgnis;
      haloCrownGrp.position.y = archetype === 'soldier' ? 0.095 : 0.065;
      sunburstCrownGrp.visible = isIgnis;
      sunburstCrownGrp.position.y = archetype === 'soldier' ? 0.095 : 0.072;
      pahadiCrownGrp.visible = !xSpec && spec.hatStyle === 'pahadi_crown';
      pahadiCrownGrp.position.y = archetype === 'soldier' ? 0.125 : archetype === 'michelle' ? 0.09 : 0.06;

      if (xSpec && xSpec.wingStyle !== 'none') {
        xSuitGroup.visible = true;
        flameMantleGrp.visible = isIgnis;
        wingLeftPivot.visible = !isIgnis;
        wingRightPivot.visible = !isIgnis;
        armorMat.color.setHex(xSpec.secondaryHex ?? 0x162033).lerp(new THREE.Color(0x0b1220), isIgnis ? 0.45 : 0.40);
        armorMat.emissive.setHex(0x000000);
        armorMat.emissiveIntensity = 0.0;
        armorMat.roughness = 0.34;
        armorMat.metalness = 0.72;
        armorMat.envMapIntensity = 0.88;
        armorTrimMat.color.setHex(xSpec.accentHex).lerp(new THREE.Color(0x6b450c), 0.28);
        armorTrimMat.emissive.setHex(0x000000);
        armorTrimMat.emissiveIntensity = 0.0;
        armorTrimMat.roughness = 0.24;
        armorTrimMat.metalness = 0.90;
        armorTrimMat.envMapIntensity = 0.94;
        wingEdgeMat.color.setHex(xSpec.accentHex).lerp(new THREE.Color(0x523108), 0.34);
        wingEdgeMat.emissive.setHex(0x000000);
        wingEdgeMat.emissiveIntensity = 0.0;
        wingEdgeMat.roughness = 0.28;
        wingEdgeMat.metalness = 0.86;
        wingEdgeMat.envMapIntensity = 0.88;
        const wingScale = 0.88 + Math.min(4, Math.max(0, xSuitLevel - 1)) * 0.09;
        wingLeftPivot.scale.setScalar(wingScale);
        wingRightPivot.scale.setScalar(wingScale);
        flameMantleGrp.scale.setScalar(0.95 + Math.min(4, Math.max(0, xSuitLevel - 1)) * 0.07);
      } else {
        xSuitGroup.visible = false;
        flameMantleGrp.visible = false;
      }
    },
    animate: (timeSec) => {
      if (haloCrownGrp.visible) {
        haloCrownGrp.rotation.z = timeSec * 0.35;
      }
      if (sunburstCrownGrp.visible) {
        sunburstCrownGrp.rotation.z = Math.sin(timeSec * 1.1) * 0.045;
      }
      if (xSuitGroup.visible) {
        const flap = Math.sin(timeSec * 1.9) * 0.075;
        wingLeftPivot.rotation.y = 0.18 + flap;
        wingRightPivot.rotation.y = -0.18 - flap;
        if (flameMantleGrp.visible) {
          for (const fl of flameLocks) {
            fl.mesh.rotation.z = fl.baseRotZ + Math.sin(timeSec * 2.4 + fl.phase) * 0.06;
            fl.mesh.rotation.x = fl.baseRotX + Math.cos(timeSec * 1.9 + fl.phase) * 0.04;
          }
        }
      }
    },
    dispose: () => {
      activeFaceTex?.dispose();
      activeFaceTex = null;
      for (const m of [
        crownGoldMat,
        topiBandMat,
        topiCrownMat,
        armorMat,
        armorTrimMat,
        wingEdgeMat,
        flameMat,
        flameBronzeMat,
        facePhotoMat,
        ...sculptedHead.materials,
      ]) {
        m.dispose();
      }
      for (const grp of [headMount, spineMount]) {
        grp.traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (g && !g.userData?.shared) g.dispose();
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
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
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
            if (!tex.userData?.shared && !disposedTextures.has(tex)) {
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

function applyEmotePivotTransform(
  leanPivot: THREE.Group,
  activeEmote: EmoteId,
  et: number,
  hasDanceClip: boolean
): void {
  if (activeEmote === 'fire_attitude') {
    const t = THREE.MathUtils.clamp(et / 3.4, 0, 1);
    const spinT = THREE.MathUtils.clamp((t - 0.22) / 0.26, 0, 1);
    const spinEase = spinT * spinT * (3 - 2 * spinT);
    const spinY = spinT > 0 && spinT < 1 ? spinEase * Math.PI * 2 : 0;
    const bounce = t < 0.22 ? Math.sin((t / 0.22) * Math.PI) * 0.08 : t > 0.48 && t < 0.78 ? Math.abs(Math.sin(et * 9.5)) * 0.06 : 0;
    const stepX = t > 0.48 && t < 0.78 ? Math.sin((t - 0.48) * 14) * 0.1 : 0;
    const pitchX = t > 0.78 ? -0.07 : t > 0.48 ? 0.08 : -0.05;
    leanPivot.rotation.set(pitchX, spinY + (t > 0.78 ? -0.22 : 0), Math.sin(et * 6) * 0.05);
    leanPivot.position.set(stepX, bounce, 0);
  } else if (activeEmote === 'disco_groove') {
    const t = THREE.MathUtils.clamp(et / 3.6, 0, 1);
    const beatBounce = Math.abs(Math.sin(et * 9.4)) * 0.11;
    const spinPhase = THREE.MathUtils.clamp((t - 0.68) / 0.24, 0, 1);
    const spinEase = spinPhase * spinPhase * (3 - 2 * spinPhase);
    const swayX = t >= 0.33 && t < 0.68 ? Math.sin(et * 4.7) * 0.18 : Math.sin(et * 4.7) * 0.07;
    leanPivot.rotation.set(
      Math.sin(et * 9.4) * 0.05,
      spinPhase > 0 ? spinEase * Math.PI * 2 : Math.sin(et * 4.7) * 0.28,
      Math.sin(et * 4.7) * 0.11
    );
    leanPivot.position.set(swayX, beatBounce, 0);
  } else if (activeEmote === 'victory_dance') {
    const groove = Math.sin(et * 8.4);
    const hop = Math.abs(Math.cos(et * 8.4));
    const extraSpin = hasDanceClip ? 0 : Math.sin(et * 4.2) * 0.38;
    leanPivot.rotation.set(groove * 0.04, extraSpin, Math.sin(et * 4.2) * 0.09);
    leanPivot.position.set(hasDanceClip ? 0 : Math.sin(et * 4.2) * 0.1, hasDanceClip ? 0 : hop * 0.13, 0);
  } else if (activeEmote === 'pushups') {
    const pump = (Math.sin(et * 5.2) + 1) * 0.5;
    leanPivot.rotation.set(Math.PI * 0.44, 0, 0);
    leanPivot.position.set(0, 0.28 + pump * 0.18, -0.24);
  } else if (activeEmote === 'penguin_glide') {
    const waddle = Math.sin(et * 8.5);
    leanPivot.rotation.set(0.06, waddle * 0.2, waddle * 0.16);
    leanPivot.position.set(waddle * 0.06, Math.abs(Math.cos(et * 8.5)) * 0.07, 0);
  } else if (activeEmote === 'snowboard_shred') {
    const carve = Math.sin(et * 5.8);
    leanPivot.rotation.set(0.08, -0.72 + carve * 0.26, carve * 0.18);
    leanPivot.position.set(carve * 0.1, Math.abs(carve) * 0.1, 0);
  } else if (activeEmote === 'champion_mvp') {
    const hop = Math.abs(Math.sin(et * 6.5));
    leanPivot.rotation.set(-0.04, Math.sin(et * 3.8) * 0.24, 0);
    leanPivot.position.set(0, hop * 0.13, 0);
  } else if (activeEmote === 'blade_katana') {
    const slash = Math.sin(et * 7.2);
    leanPivot.rotation.set(0.09, slash * 0.36, slash * 0.1);
    leanPivot.position.set(slash * 0.08, Math.abs(slash) * 0.04, 0);
  } else if (activeEmote === 'blizzard_howl') {
    const beat = Math.sin(et * 10.5);
    const roar = Math.min(1, Math.max(0, (et - 0.55) * 3.0));
    leanPivot.rotation.set(-0.14 * roar, beat * 0.08 * (1 - roar), 0);
    leanPivot.position.set(0, Math.abs(beat) * 0.08 * (1 - roar) + roar * 0.05, 0);
  } else if (activeEmote === 'frost_crown') {
    const sway = Math.sin(et * 4.5);
    leanPivot.rotation.set(-0.04, sway * 0.16, 0);
    leanPivot.position.set(0, Math.abs(Math.sin(et * 2.2)) * 0.04, 0);
  } else if (activeEmote === 'backflip_gun') {
    const t = THREE.MathUtils.clamp(et / 2.6, 0, 1);
    const jumpArc = t < 0.72 ? Math.sin((t / 0.72) * Math.PI) : 0;
    const flipAngle =
      t < 0.14
        ? THREE.MathUtils.lerp(0, 0.34, t / 0.14)
        : t < 0.72
        ? THREE.MathUtils.lerp(0.34, -Math.PI * 2, (t - 0.14) / 0.58)
        : 0;
    leanPivot.rotation.set(flipAngle, Math.sin(t * Math.PI * 2) * 0.22, 0);
    leanPivot.position.set(0, 0.88 + jumpArc * 1.38 - (t < 0.14 ? 0.2 : 0), Math.sin(t * Math.PI) * 0.12);
  } else if (activeEmote === 'salute') {
    leanPivot.rotation.set(-0.03, 0, 0);
    leanPivot.position.set(0, 0, 0);
  } else {
    leanPivot.rotation.set(0, Math.sin(et * 3.5) * 0.08, Math.sin(et * 5.5) * 0.05);
    leanPivot.position.set(0, Math.abs(Math.sin(et * 6.5)) * 0.04, 0);
  }
  leanPivot.scale.set(1, 1, 1);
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
    vaultProgress?: number;
    vaultKind?: 'window' | 'wall';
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

    if (opts.activeEmote === 'fire_attitude') {
      const t = THREE.MathUtils.clamp(et / 3.4, 0, 1);
      if (t < 0.22) {
        // Phase 1: Collar wipe + confident athletic squat
        const p = Math.sin((t / 0.22) * Math.PI);
        tiltSpineInRootSpace(root, bones.spine, -0.08, 0.12 * p, -0.06 * p);
        tiltSpineInRootSpace(root, bones.spine2, -0.06, 0.14 * p, 0);
        tiltSpineInRootSpace(root, bones.head, 0.04, -0.18 * p, 0.06);
        aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.54, 0.45 * p, 0.58, 1);
        aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.22, 0.92, 0.25, 1);
        aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.46, -0.62, 0.34, 1);
        aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.18, -0.45, 0.72, 1);
        aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.18, -0.82, 0.36 * p, 0.9);
        aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.06, -0.88, -0.34 * p, 0.9);
        aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.18, -0.82, 0.36 * p, 0.9);
        aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.06, -0.88, -0.34 * p, 0.9);
      } else if (t < 0.48) {
        // Phase 2: 360 Swagger Turn with flared arms
        tiltSpineInRootSpace(root, bones.spine, -0.14, 0, 0);
        tiltSpineInRootSpace(root, bones.head, -0.08, 0, 0.05);
        aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.85, -0.12, 0.28, 1);
        aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.68, 0.16, 0.55, 1);
        aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.85, -0.12, 0.28, 1);
        aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.68, 0.16, 0.55, 1);
        aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.14, -0.86, 0.28, 0.88);
        aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.92, -0.28, 0.88);
        aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.14, -0.86, 0.28, 0.88);
        aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.92, -0.28, 0.88);
      } else if (t < 0.78) {
        // Phase 3: Double finger-gun / sidearm fire-snap in athletic lunge
        const snap = Math.sin((t - 0.48) * 26);
        const kick = Math.max(0, snap) * 0.24;
        tiltSpineInRootSpace(root, bones.spine, 0.1, snap * 0.12, 0);
        tiltSpineInRootSpace(root, bones.spine2, 0.06, -0.16, 0);
        tiltSpineInRootSpace(root, bones.head, -0.05, 0.16, -0.06);
        aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.22, 0.14 + kick, 0.94, 1);
        aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.08, 0.2 + kick * 1.1, 0.92, 1);
        aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.26, 0.18 - kick * 0.6, 0.92, 1);
        aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.05, 0.24, 0.92, 1);
        aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.16, -0.78, 0.52, 0.92);
        aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.06, -0.82, -0.48, 0.92);
        aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.16, -0.88, -0.28, 0.92);
        aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.94, -0.12, 0.92);
      } else {
        // Phase 4: Heroic crossed-arms Victory Attitude lock
        tiltSpineInRootSpace(root, bones.spine, -0.1, -0.12, 0);
        tiltSpineInRootSpace(root, bones.head, -0.06, 0.18, 0.05);
        aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.34, -0.44, 0.78, 1);
        aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.62, 0.14, 0.68, 1);
        aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, -0.48, 0.78, 1);
        aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.62, 0.14, 0.68, 1);
        aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.16, -0.94, 0.12, 0.86);
        aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.16, -0.94, -0.08, 0.86);
      }
    } else if (opts.activeEmote === 'disco_groove') {
      const beat = Math.sin(et * 9.4);
      const halfBeat = Math.sin(et * 4.7);
      const kneeL = Math.max(0, beat);
      const kneeR = Math.max(0, -beat);
      tiltSpineInRootSpace(root, bones.spine, 0.06 + Math.abs(beat) * 0.05, halfBeat * 0.24, halfBeat * 0.12);
      tiltSpineInRootSpace(root, bones.spine2, -0.04, -halfBeat * 0.18, -halfBeat * 0.08);
      tiltSpineInRootSpace(root, bones.head, Math.sin(et * 9.4) * 0.11, halfBeat * 0.15, halfBeat * 0.1);
      // Alternating Disco Travolta high point + hip snap
      if (halfBeat >= 0) {
        aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.58, 0.86, 0.34, 1);
        aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.35, 0.94, 0.22, 1);
        aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.45, -0.55, 0.56, 1);
        aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.45, -0.25, 0.76, 1);
      } else {
        aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.58, 0.86, 0.34, 1);
        aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.35, 0.94, 0.22, 1);
        aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.45, -0.55, 0.56, 1);
        aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.45, -0.25, 0.76, 1);
      }
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.12 + kneeL * 0.08, -0.78 + kneeL * 0.28, 0.24 + kneeL * 0.48, 0.92);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.05, -0.84, -0.24 - kneeL * 0.48, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.12 - kneeR * 0.08, -0.78 + kneeR * 0.28, 0.24 + kneeR * 0.48, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.05, -0.84, -0.24 - kneeR * 0.48, 0.92);
    } else if (opts.activeEmote === 'salute') {
      // Standing tall, crisp heel click & eyebrow salute (+Z front)
      const snap = Math.min(1, et * 5.0);
      tiltSpineInRootSpace(root, bones.spine, -0.06 * snap, 0, 0);
      tiltSpineInRootSpace(root, bones.head, -0.04 * snap, 0.06 * snap, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.52, 0.25, 0.82, snap);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.36, 0.88, 0.30, snap);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.14, -0.96, 0.20, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.06, -0.94, 0.30, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.05, -0.98, 0.04, 0.88);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.05, -0.98, 0.04, 0.88);
    } else if (opts.activeEmote === 'wave') {
      const wag = Math.sin(et * 9.5) * 0.42;
      const sway = Math.sin(et * 4.75);
      tiltSpineInRootSpace(root, bones.spine, -0.05, sway * 0.1, sway * 0.08);
      tiltSpineInRootSpace(root, bones.head, -0.04, 0.08, sway * 0.08);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.45 + wag * 0.2, 0.72, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, wag, 0.88, 0.38, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.18, -0.92, 0.25, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.08, -0.88, 0.42, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.09, -0.94, 0.14 + sway * 0.08, 0.86);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.09, -0.94, 0.14 - sway * 0.08, 0.86);
    } else if (opts.activeEmote === 'clap') {
      const clapSpread = 0.05 + Math.abs(Math.sin(et * 9.5)) * 0.48;
      const step = Math.sin(et * 4.75);
      tiltSpineInRootSpace(root, bones.spine, 0.07, step * 0.14, step * 0.05);
      tiltSpineInRootSpace(root, bones.head, Math.sin(et * 9.5) * 0.09, step * 0.1, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.32, -0.42, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.48 - clapSpread, 0.28, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.32, -0.42, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.48 + clapSpread, 0.28, 0.85, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.11, -0.88, 0.18 + Math.max(0, step) * 0.22, 0.88);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.11, -0.88, 0.18 + Math.max(0, -step) * 0.22, 0.88);
    } else if (opts.activeEmote === 'flex') {
      const pulse = 0.1 * Math.sin(et * 6.0);
      tiltSpineInRootSpace(root, bones.spine, -0.12 - Math.abs(pulse) * 0.4, 0, 0);
      tiltSpineInRootSpace(root, bones.spine2, -0.08, 0, 0);
      tiltSpineInRootSpace(root, bones.head, -0.05, Math.sin(et * 3) * 0.18, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.82, 0.26 + pulse, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.22, 0.92, 0.34, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.82, 0.26 + pulse, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.22, 0.92, 0.34, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.22, -0.84, 0.3, 0.9);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.06, -0.9, -0.28, 0.9);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.22, -0.84, 0.3, 0.9);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.06, -0.9, -0.28, 0.9);
    } else if (opts.activeEmote === 'pushups') {
      const pump = (Math.sin(et * 5.2) + 1) * 0.5;
      tiltSpineInRootSpace(root, bones.spine, -0.12 + pump * 0.08, 0, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.22 - pump * 0.18, -0.92 + pump * 0.24, 0.30, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.04, -0.98, 0.18, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.22 + pump * 0.18, -0.92 + pump * 0.24, 0.30, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.04, -0.98, 0.18, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.06, -0.99, -0.04, 0.92);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.02, -0.99, 0.06, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.06, -0.99, -0.04, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.02, -0.99, 0.06, 0.92);
    } else if (opts.activeEmote === 'victory_dance' && !opts.hasDanceClip) {
      // Energetic Bhangra / shuffle with real high-knee pumping & shoulder bounces
      const groove = Math.sin(et * 8.4);
      const kneeL = Math.max(0, groove);
      const kneeR = Math.max(0, -groove);
      tiltSpineInRootSpace(root, bones.spine, 0.06, groove * 0.24, groove * 0.1);
      tiltSpineInRootSpace(root, bones.spine2, -0.05, -groove * 0.14, 0);
      tiltSpineInRootSpace(root, bones.head, Math.abs(groove) * 0.12, groove * 0.12, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.52, 0.58 + groove * 0.34, 0.62, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.22, 0.88, 0.44, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.52, 0.58 - groove * 0.34, 0.62, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.22, 0.88, 0.44, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.14, -0.78 + kneeL * 0.34, 0.2 + kneeL * 0.58, 0.92);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.82, -0.2 - kneeL * 0.56, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.14, -0.78 + kneeR * 0.34, 0.2 + kneeR * 0.58, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.82, -0.2 - kneeR * 0.56, 0.92);
    } else if (opts.activeEmote === 'penguin_glide') {
      const flap = Math.sin(et * 12.5);
      const waddle = Math.sin(et * 8.5);
      tiltSpineInRootSpace(root, bones.spine, 0.08, waddle * 0.18, waddle * 0.16);
      tiltSpineInRootSpace(root, bones.head, 0.04, -waddle * 0.12, waddle * 0.12);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.82, -0.35 + flap * 0.38, 0.32, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.86, -0.25 + flap * 0.44, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.82, -0.35 - flap * 0.38, 0.32, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.86, -0.25 - flap * 0.44, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.16, -0.82, 0.28 + Math.max(0, waddle) * 0.28, 0.9);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.08, -0.88, -0.28, 0.9);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.16, -0.82, 0.28 + Math.max(0, -waddle) * 0.28, 0.9);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.08, -0.88, -0.28, 0.9);
    } else if (opts.activeEmote === 'frost_crown') {
      const sway = Math.sin(et * 4.5) * 0.12;
      tiltSpineInRootSpace(root, bones.spine, -0.12, sway, 0);
      tiltSpineInRootSpace(root, bones.head, -0.09, -sway, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.36, 0.86, 0.54, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.1, 0.96, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, -0.22, 0.78, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.28, 0.32, 0.86, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.14, -0.86, 0.36, 0.9);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.88, -0.32, 0.9);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.14, -0.92, -0.18, 0.9);
    } else if (opts.activeEmote === 'snowboard_shred') {
      const carve = Math.sin(et * 5.8);
      tiltSpineInRootSpace(root, bones.spine, 0.14, 0.35 + carve * 0.22, -carve * 0.15);
      tiltSpineInRootSpace(root, bones.head, -0.08, -0.25, carve * 0.1);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.85, 0.08 + carve * 0.28, 0.38, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.78, 0.18 + carve * 0.22, 0.46, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.85, 0.08 - carve * 0.28, 0.38, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.78, 0.18 - carve * 0.22, 0.46, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.2, -0.72, 0.56, 0.92);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.06, -0.76, -0.56, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.2, -0.72, 0.56, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.06, -0.76, -0.56, 0.92);
    } else if (opts.activeEmote === 'blizzard_howl') {
      const beat = Math.sin(et * 10.5);
      const roar = Math.min(1, Math.max(0, (et - 0.55) * 3.0));
      tiltSpineInRootSpace(root, bones.spine, -0.28 * roar, beat * 0.12 * (1 - roar), 0);
      tiltSpineInRootSpace(root, bones.head, -0.35 * roar, beat * 0.1, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.58 - roar * 0.28, -0.15 + roar * 0.88, 0.62, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.26 - roar * 0.18, 0.38 + roar * 0.55, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.58 + roar * 0.28, -0.15 + roar * 0.88, 0.62, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.26 + roar * 0.18, 0.38 + roar * 0.55, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.2, -0.76, 0.44, 0.92);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.05, -0.82, -0.4, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.2, -0.76, 0.44, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.05, -0.82, -0.4, 0.92);
    } else if (opts.activeEmote === 'blade_katana') {
      const slash = Math.sin(et * 7.2);
      tiltSpineInRootSpace(root, bones.spine, 0.12, slash * 0.42, slash * 0.12);
      tiltSpineInRootSpace(root, bones.head, -0.06, -slash * 0.18, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.35 + slash * 0.68, 0.32 - slash * 0.45, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, slash * 0.65, 0.38, 0.82, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.34, -0.38, 0.76, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.22, -0.18, 0.9, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.18, -0.72, 0.56, 0.92);
      aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.05, -0.82, -0.46, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.18, -0.88, -0.34, 0.92);
      aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.94, -0.16, 0.92);
    } else if (opts.activeEmote === 'champion_mvp') {
      const sway = Math.sin(et * 3.8);
      tiltSpineInRootSpace(root, bones.spine, -0.14, sway * 0.22, sway * 0.08);
      tiltSpineInRootSpace(root, bones.head, -0.1, sway * 0.14, 0);
      aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.42, 0.84, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, -0.15, 0.96, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.42, 0.84, 0.52, 1);
      aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.15, 0.96, 0.36, 1);
      aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.14, -0.88 + Math.max(0, sway) * 0.14, 0.28, 0.9);
      aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.14, -0.88 + Math.max(0, -sway) * 0.14, 0.28, 0.9);
    } else if (opts.activeEmote === 'backflip_gun') {
      const t = THREE.MathUtils.clamp(et / 2.6, 0, 1);
      const tucked = t >= 0.14 && t < 0.72;
      if (tucked) {
        tiltSpineInRootSpace(root, bones.spine, 0.2, 0, 0);
        aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.08, -0.64, 0.82, 0.94);
        aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.78, -0.68, 0.94);
        aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.08, -0.68, 0.76, 0.94);
        aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.78, -0.64, 0.94);
      } else {
        tiltSpineInRootSpace(root, bones.spine, -0.08, t >= 0.72 ? -0.18 : 0, 0);
        if (t >= 0.72) {
          aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.14, -0.84, 0.4, 0.9);
          aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.05, -0.86, -0.38, 0.9);
          aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.14, -0.92, -0.2, 0.9);
        }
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

  // Realistic human parkour window/wall vault pose (hand plant -> tucked leg swing -> smooth land)
  const vp = opts.vaultProgress ?? -1;
  if (vp >= 0 && vp <= 1) {
    const isWindow = opts.vaultKind !== 'wall';
    const plantEnv = Math.sin(THREE.MathUtils.clamp(vp / 0.45, 0, 1) * Math.PI);
    const tuckEnv = Math.sin(THREE.MathUtils.clamp((vp - 0.14) / 0.72, 0, 1) * Math.PI);
    const sideTwist = isWindow ? Math.sin(THREE.MathUtils.clamp((vp - 0.22) / 0.56, 0, 1) * Math.PI) : 0;
    // Torso leans forward decisively over the window sill, then levels and recovers
    tiltSpineInRootSpace(root, bones.spine, 0.34 * tuckEnv + 0.18 * plantEnv, sideTwist * 0.26, sideTwist * 0.14);
    tiltSpineInRootSpace(root, bones.spine2, 0.16 * tuckEnv, -sideTwist * 0.12, 0);
    tiltSpineInRootSpace(root, bones.head, -0.26 * tuckEnv, 0, 0);
    // Lead knee drives high first, trailing leg follows cleanly over the wooden sill
    const leadTuck = Math.sin(THREE.MathUtils.clamp(vp / 0.78, 0, 1) * Math.PI);
    const trailTuck = Math.sin(THREE.MathUtils.clamp((vp - 0.14) / 0.78, 0, 1) * Math.PI);
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.10 + sideTwist * 0.14, -0.52 + 0.34 * leadTuck, 0.88 * leadTuck, 0.96);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.04, -0.78, -0.82 * leadTuck, 0.96);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.10 + sideTwist * 0.12, -0.60 + 0.30 * trailTuck, 0.76 * trailTuck, 0.96);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.04, -0.82, -0.76 * trailTuck, 0.96);
    // Left arm plants down onto the window sill while right keeps weapon close/ready
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.28, -0.72 * plantEnv - 0.22 * (1 - plantEnv), 0.72, 0.96);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, 0.04, -0.58 * plantEnv, 0.82, 0.96);
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.26, -0.52 * plantEnv - 0.18 * (1 - plantEnv), 0.76, 0.94);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.08, -0.24 * plantEnv, 0.88, 0.94);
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

  // Two-handed Weapon Grip Pose in root (+Z front) space — tight palm contact on pistol grip & handguard
  if (opts.lobbyStance) {
    // Grounded confident tactical A-stance (plants BOTH boots firmly on the stone tiles)
    aimBoneSegmentInRootSpace(root, bones.leftUpLeg, bones.leftLeg, 0.08, -0.97, 0.12, 0.78);
    aimBoneSegmentInRootSpace(root, bones.leftLeg, bones.leftFoot, 0.02, -0.99, -0.04, 0.78);
    aimBoneSegmentInRootSpace(root, bones.rightUpLeg, bones.rightLeg, -0.09, -0.99, 0.05, 0.88);
    aimBoneSegmentInRootSpace(root, bones.rightLeg, bones.rightFoot, -0.02, -0.99, -0.02, 0.88);
    // BGMI Tactical Ready Hold: right palm snug on pistol grip, left palm cradling UP under rail/handguard
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.22, -0.80, 0.18, 0.96);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.06, 0.02, 0.96, 0.96);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.24, -0.74, 0.48, 0.96);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.56, 0.06, 0.78, 0.96);
  } else {
    // Combat Forward Aim Hold: Right shoulder & hand aiming +Z forward, Left hand tucked forward under handguard
    const recoilLift = opts.shootBlend * (0.14 + (opts.isShooting ? Math.sin(opts.timeSec * 44) * 0.06 : 0));
    tiltSpineInRootSpace(root, bones.spine, -recoilLift * 0.25, 0, 0);
    aimBoneSegmentInRootSpace(root, bones.rightArm, bones.rightForeArm, -0.14, -0.32 + recoilLift * 0.35, 0.92, 0.96);
    aimBoneSegmentInRootSpace(root, bones.rightForeArm, bones.rightHand, 0.08, 0.22 + recoilLift * 0.25, 0.96, 0.96);
    aimBoneSegmentInRootSpace(root, bones.leftArm, bones.leftForeArm, 0.22, -0.44 + recoilLift * 0.2, 0.86, 0.96);
    aimBoneSegmentInRootSpace(root, bones.leftForeArm, bones.leftHand, -0.34, 0.08 + recoilLift * 0.2, 0.88, 0.96);
  }

  // Mixamo finger bones extend along +Y and palm faces -X -> positive Z rotation curls fingers cleanly INTO the palm!
  for (const f of bones.rightFingers) {
    _tmpEuler.set(0, 0, 0.98, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    f.quaternion.multiply(_tmpQuat);
  }
  for (const f of bones.leftFingers) {
    _tmpEuler.set(0, 0, 0.96, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    f.quaternion.multiply(_tmpQuat);
  }
  if (bones.rightThumb) {
    _tmpEuler.set(-0.22, 0, 0.48, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    bones.rightThumb.quaternion.multiply(_tmpQuat);
  }
  if (bones.leftThumb) {
    _tmpEuler.set(0.22, 0, 0.46, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    bones.leftThumb.quaternion.multiply(_tmpQuat);
  }
}

// Local grip anchor aligned directly onto pistol grip behind magwell (right palm hugs grip, not receiver side)
const _WEAPON_GRIP_LOCAL = new THREE.Vector3(-0.008, -0.042, -0.062);
const _gripOffsetWorld = new THREE.Vector3();
const _basisRight = new THREE.Vector3();
const _basisUp = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _worldUpVec = new THREE.Vector3(0, 1, 0);
const _palmFingerPos = new THREE.Vector3();

function getHandPalmInRootSpace(
  root: THREE.Object3D,
  handBone: THREE.Object3D,
  fingerBone: THREE.Object3D | undefined,
  out: THREE.Vector3
): THREE.Vector3 {
  handBone.updateWorldMatrix(true, false);
  handBone.getWorldPosition(out);
  if (fingerBone) {
    fingerBone.updateWorldMatrix(true, false);
    fingerBone.getWorldPosition(_palmFingerPos);
    out.lerp(_palmFingerPos, 0.52);
  }
  return root.worldToLocal(out);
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
  const hasRight = Boolean(bones.rightHand);
  if (hasRight && bones.rightHand) {
    getHandPalmInRootSpace(root, bones.rightHand, bones.rightFingers[0], _handRightRoot);
  } else {
    const yOff = opts.posture === 'prone' ? 0.36 : opts.posture === 'crouch' ? 0.92 : 1.24;
    _handRightRoot.set(-0.18 - (opts.peekLean ?? 0) * 0.12, yOff, 0.28);
  }

  if (opts.lobbyStance) {
    // Lock barrel EXACTLY from actual right palm center to left palm center so gun never detaches from ANY 360° angle!
    if (hasRight && bones.leftHand) {
      getHandPalmInRootSpace(root, bones.leftHand, bones.leftFingers[0], _handLeftRoot);
      _aimDirRoot.subVectors(_handLeftRoot, _handRightRoot);
      // Keep natural slight horizontal/downward rifle angle without breaking palm contact
      _aimDirRoot.y = THREE.MathUtils.clamp(_aimDirRoot.y, -0.18, 0.08);
      if (_aimDirRoot.lengthSq() < 1e-4) _aimDirRoot.set(0.84, -0.12, 0.52);
      _aimDirRoot.normalize();
    } else {
      _aimDirRoot.set(0.84, -0.12, 0.52).normalize();
    }
  } else {
    const pitchLift = (opts.recoilPitch ?? 0) - opts.shootBlend * 0.055;
    _aimDirRoot.set(0, Math.sin(pitchLift), Math.cos(pitchLift)).normalize();
  }

  // Orthonormal upright basis keeps gun magazine ALWAYS pointing cleanly down & sight UP
  _basisRight.crossVectors(_worldUpVec, _aimDirRoot).normalize();
  if (_basisRight.lengthSq() < 1e-4) _basisRight.set(1, 0, 0);
  _basisUp.crossVectors(_aimDirRoot, _basisRight).normalize();
  _basisMat.makeBasis(_basisRight, _basisUp, _aimDirRoot);
  weaponGroup.quaternion.setFromRotationMatrix(_basisMat);
  if (opts.drawTilt) weaponGroup.rotateZ(opts.drawTilt);

  // Anchor weapon origin so pistolGrip local point lands EXACTLY inside the right palm!
  _gripOffsetWorld.copy(_WEAPON_GRIP_LOCAL).applyQuaternion(weaponGroup.quaternion);
  weaponGroup.position.copy(_handRightRoot).sub(_gripOffsetWorld);
  weaponGroup.position.y += opts.drawDrop ?? 0;
  weaponGroup.position.z += opts.recoilZ ?? 0;
}

let cachedPetFurBump: THREE.CanvasTexture | null = null;
function getPetFurBumpTexture(): THREE.CanvasTexture {
  if (cachedPetFurBump) return cachedPetFurBump;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 918273;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 640; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const len = 5 + rand() * 8;
      const light = rand() > 0.48;
      ctx.strokeStyle = light ? 'rgba(215,215,215,0.28)' : 'rgba(35,35,35,0.32)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 2.2, y + len);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.NoColorSpace;
  tex.userData.shared = true;
  cachedPetFurBump = tex;
  return tex;
}

/**
 * Averages vertex normals across vertices sharing the same quantized 3D position
 * while preserving vertex order, indices, and SkinnedMesh skinIndex/skinWeight data.
 */
function smoothSharedPositionNormals(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position');
  if (!pos) return;
  geo.computeVertexNormals();
  const norm = geo.getAttribute('normal');
  if (!norm) return;

  const sums = new Map<string, [number, number, number]>();
  const quant = 1000;
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * quant)},${Math.round(pos.getY(i) * quant)},${Math.round(pos.getZ(i) * quant)}`;
    const acc = sums.get(k);
    if (acc) {
      acc[0] += norm.getX(i);
      acc[1] += norm.getY(i);
      acc[2] += norm.getZ(i);
    } else {
      sums.set(k, [norm.getX(i), norm.getY(i), norm.getZ(i)]);
    }
  }
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * quant)},${Math.round(pos.getY(i) * quant)},${Math.round(pos.getZ(i) * quant)}`;
    const acc = sums.get(k);
    if (!acc) continue;
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    norm.setXYZ(i, acc[0] / len, acc[1] / len, acc[2] / len);
  }
  norm.needsUpdate = true;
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
  private readonly foxFeatureGroup: THREE.Group | null = null;
  private readonly headBoneRef: THREE.Object3D | null = null;
  private headBaseQuat: THREE.Quaternion | null = null;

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

    const furBump = getPetFurBumpTexture();
    this.model.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        if (this.archetype === 'fox' && mesh.geometry && !mesh.geometry.userData?.smoothedNormals) {
          // Clone geometry once before smoothing normals so shared GLB buffer stays clean
          const clonedGeo = mesh.geometry.clone();
          smoothSharedPositionNormals(clonedGeo);
          clonedGeo.userData = { ...clonedGeo.userData, smoothedNormals: true };
          mesh.geometry = clonedGeo;
        } else if (!mesh.geometry.attributes.normal) {
          mesh.geometry.computeVertexNormals();
        }
        const orig = mesh.material;
        if (orig) {
          const cloned = Array.isArray(orig) ? orig.map((m) => m.clone()) : [orig.clone()];
          for (const m of cloned) {
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const std = m as THREE.MeshStandardMaterial;
              const lum = 0.299 * std.color.r + 0.587 * std.color.g + 0.114 * std.color.b;
              const isFeatureMat = /eye|pupil|iris|beak|bill|mouth|nose|visor|hoof|black|dark|claw|mane|tail/i.test(std.name);
              if (this.archetype === 'robot') {
                std.roughness = isFeatureMat ? 0.14 : 0.36;
                std.metalness = isFeatureMat ? 0.48 : 0.74;
                std.envMapIntensity = 0.92;
              } else if (this.archetype === 'horse') {
                std.roughness = isFeatureMat ? 0.48 : 0.84;
                std.metalness = 0.03;
                std.bumpMap = furBump;
                std.bumpScale = 0.012;
                std.envMapIntensity = 0.42;
              } else {
                // Smooth warm fur coat with subtle sheen so dark/russet pelts stay readable, never pure black!
                std.roughness = isFeatureMat ? 0.36 : 0.72;
                std.metalness = isFeatureMat ? 0.08 : 0.06;
                std.bumpMap = isFeatureMat ? null : furBump;
                std.bumpScale = isFeatureMat ? 0 : 0.016;
                std.envMapIntensity = isFeatureMat ? 0.72 : 0.78;
              }
              if (!isFeatureMat && lum >= 0.08) {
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

    // Subtle flush dark almond eyes & leather nose cap on Fox.glb (no protruding cartoon marbles)
    if (this.archetype === 'fox') {
      const headBone = this.model.getObjectByName('b_Head_05') ?? null;
      this.headBoneRef = headBone;
      if (headBone) {
        this.headBaseQuat = headBone.quaternion.clone();
        const foxMeshes: THREE.Mesh[] = [];
        this.model.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) foxMeshes.push(o as THREE.Mesh);
        });
        const eyeMat = new THREE.MeshPhysicalMaterial({
          color: 0x16100e,
          roughness: 0.08,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.4,
        });
        const noseMat = new THREE.MeshStandardMaterial({
          color: 0x1a1412,
          roughness: 0.34,
          metalness: 0.06,
        });
        const eyeGeo = new THREE.SphereGeometry(0.0082, 12, 10);
        const noseGeo = new THREE.SphereGeometry(0.0095, 10, 8);
        const featGrp = new THREE.Group();
        featGrp.name = 'FoxFacialFeatures';

        const worldScale = new THREE.Vector3();
        headBone.getWorldScale(worldScale);
        featGrp.scale.set(
          1 / Math.max(1e-4, worldScale.x),
          1 / Math.max(1e-4, worldScale.y),
          1 / Math.max(1e-4, worldScale.z)
        );
        headBone.add(featGrp);
        headBone.updateMatrixWorld(true);
        const toFeatLocal = (worldPt: THREE.Vector3) => featGrp.worldToLocal(worldPt.clone());

        const box = new THREE.Box3().setFromObject(this.model);
        const sz = box.getSize(new THREE.Vector3());
        const cx = (box.min.x + box.max.x) * 0.5;
        const noseRayOrigin = new THREE.Vector3(cx, box.min.y + sz.y * 0.69, box.max.z + 0.35);
        const ray = new THREE.Raycaster(noseRayOrigin, new THREE.Vector3(0, 0, -1), 0.01, 1.5);
        const noseHits = ray.intersectObjects(foxMeshes, false);
        const nosePos = noseHits.length > 0
          ? noseHits[0].point.clone().add(new THREE.Vector3(0, -0.002, -0.004))
          : new THREE.Vector3(cx, box.min.y + sz.y * 0.69, box.max.z - 0.012);
        const noseMesh = new THREE.Mesh(noseGeo, noseMat);
        noseMesh.scale.set(1.18, 0.72, 0.68);
        noseMesh.position.copy(toFeatLocal(nosePos));
        featGrp.add(noseMesh);

        for (const side of [-1, 1]) {
          const eyeOrigin = new THREE.Vector3(
            cx + side * sz.x * 0.23,
            box.min.y + sz.y * 0.79,
            box.max.z + 0.35
          );
          const eyeDir = new THREE.Vector3(-side * 0.18, -0.05, -1).normalize();
          const eRay = new THREE.Raycaster(eyeOrigin, eyeDir, 0.01, 1.5);
          const hits = eRay.intersectObjects(foxMeshes, false);
          const hitPt = hits.length > 0
            ? hits[0].point.clone().add(new THREE.Vector3(-side * 0.002, 0.001, -0.004))
            : new THREE.Vector3(
                cx + side * sz.x * 0.19,
                box.min.y + sz.y * 0.79,
                box.max.z - sz.z * 0.14
              );
          const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
          eyeMesh.scale.set(1.05, 0.85, 0.52);
          eyeMesh.rotation.y = side * 0.42;
          eyeMesh.position.copy(toFeatLocal(hitPt));
          featGrp.add(eyeMesh);
        }
        this.foxFeatureGroup = featGrp;
      }
    }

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
    const hasEmbeddedTex = this.bodyMaterials.some((m) => Boolean(m.map));
    if (this.archetype === 'robot') {
      _cTmp.setHex(v.bodyHex);
    } else if (hasEmbeddedTex) {
      // Preserve Fox.glb / Bird GLB original painted face, dark eyes, nose, white cheeks & tail tip!
      _cTmp.setHex(v.bodyHex);
      const lum = 0.299 * _cTmp.r + 0.587 * _cTmp.g + 0.114 * _cTmp.b;
      if (this.archetype === 'fox' || lum < 0.26) {
        _cTmp.setHex(0xffffff);
      } else {
        _cTmp.lerp(_WHITE_COLOR, 0.62);
      }
    } else {
      _cTmp.setHex(v.bodyHex);
      const lum = 0.299 * _cTmp.r + 0.587 * _cTmp.g + 0.114 * _cTmp.b;
      if (lum < 0.22) {
        _cTmp.lerp(new THREE.Color(0xc27b48), 0.58);
      }
    }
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
      const idleBreath = Math.sin(timeSec * 2.1) * 0.008;
      this.orientPivot.position.y = idleBreath;
      this.orientPivot.rotation.set(0, Math.sin(timeSec * 0.85) * 0.06, Math.sin(timeSec * 1.4) * 0.012);
      this.shadowDisc.scale.setScalar(this.archetype === 'horse' ? 1.18 : 1.0);
    }
    if (this.headBoneRef && this.headBaseQuat && anim === 'idle') {
      // Subtle curious fox head tilt & look-around
      const tilt = Math.sin(timeSec * 1.15) * 0.075;
      const nod = Math.sin(timeSec * 0.72 + 1.1) * 0.05;
      _tmpEuler.set(tilt, nod, 0, 'XYZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      this.headBoneRef.quaternion.multiply(_tmpQuat);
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
      this.bones.head.add(this.gearBundle.headAnchor);
      this.bones.head.add(this.cosmeticRig.headMount);
      setAttachmentInverseBoneScale(this.bones.head, this.gearBundle.headAnchor, this.root);
      setAttachmentInverseBoneScale(this.bones.head, this.cosmeticRig.headMount, this.root);
    }
    if (this.bones.spine) {
      this.bones.spine.add(this.gearBundle.backAnchor);
      this.bones.spine.add(this.cosmeticRig.spineMount);
      setAttachmentInverseBoneScale(this.bones.spine, this.gearBundle.backAnchor, this.root);
      setAttachmentInverseBoneScale(this.bones.spine, this.cosmeticRig.spineMount, this.root);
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
    bagLevel = 0,
    xSuitLevel = 1
  ): void {
    const eq = normalizeEquippedSkins(equippedSkins);
    const sig = `${creatureId}|${weaponId}|${helmetLevel}|${bagLevel}|${eq.xsuit}|${eq.outfit}|${eq.gun}|${eq.helmet}|${eq.cap}|${eq.bag}|${xSuitLevel}`;
    if (sig === this.lastAppearanceSig) return;
    this.lastAppearanceSig = sig;
    this.currentWeaponId = weaponId;
    const gunSpec = ALL_SKIN_CATALOG.find((s) => s.id === eq.gun);
    this.weaponBundle.setWeapon(
      weaponId,
      undefined,
      resolveSkinTint(eq.gun, parseHexColor(WEAPON_SPECS[weaponId]?.color, 0x334155)),
      gunSpec?.accentHex ?? null,
      gunSpec?.rarity === 'Mythic' || gunSpec?.rarity === 'Conqueror' ? gunSpec.accentHex : null,
      eq.gun
    );
    const cSpec = CREATURE_CATALOG.find((c) => c.id === creatureId) ?? CREATURE_CATALOG[0];
    const hasXSuit = Boolean(eq.xsuit && eq.xsuit !== 'xsuit_none');
    const bagSkin = ALL_SKIN_CATALOG.find((s) => s.id === eq.bag);
    this.gearBundle.setGear({
      helmetLevel,
      bagLevel,
      helmetHex: resolveSkinTint(eq.helmet, 0x374151),
      capHex: resolveSkinTint(eq.cap, cSpec.primaryHex),
      bagHex: resolveSkinTint(eq.bag, 0x334155),
      accentHex: hasXSuit ? 0xe6b85c : cSpec.accentHex,
      showCap: false,
      spetsnaz: helmetLevel >= 3,
      strapHex: bagSkin && eq.bag !== 'bag_ranger' ? bagSkin.primaryHex : 0x0c5b91,
      showStraps: bagLevel > 0 || hasXSuit,
      fitHumanGlb: this.archetype === 'soldier' || this.archetype === 'xbot',
    });
    cloneAndStyleMaterials(this.model, this.archetype, creatureId, equippedSkins);
    this.cosmeticRig.updateLook(creatureId, equippedSkins, xSuitLevel, undefined, this.archetype);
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
    if (this.bones.hips && !opts.activeEmote) {
      this.bones.hips.position.x = this.bones.hipsBindX;
      this.bones.hips.position.z = this.bones.hipsBindZ;
    }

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
      applyEmotePivotTransform(this.leanPivot, opts.activeEmote, opts.emotePhaseSec ?? 0, Boolean(this.actions.dance));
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
    hipsBindX: 0,
    hipsBindZ: 0,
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
    leftFingers: [],
    rightFingers: [],
    leftThumb: null,
    rightThumb: null,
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
    status: 'loading',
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
    if (
      this.state.sourceType === 'sample' &&
      shouldUseBuiltinRealisticRig(this.loadout.creatureId, this.loadout.equippedSkins?.xsuit)
    ) {
      return false;
    }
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

  public disableGlb(): void {
    this.loadSeq++;
    this.state.enabled = false;
    this.state.sourceType = 'builtin';
    this.state.sourceLabel = 'Sculpted Operator';
    this.state.status = 'idle';
    this.state.errorMessage = undefined;
    this.root.visible = false;
    this.emitState();
  }

  public useBuiltinOperator(): void {
    this.disableGlb();
  }

  public setLoadout(next: Partial<GlbLoadoutConfig>): void {
    const prevCreature = this.loadout.creatureId;
    this.loadout = { ...this.loadout, ...next };
    const eq = normalizeEquippedSkins(this.loadout.equippedSkins);
    const gunSpec = ALL_SKIN_CATALOG.find((s) => s.id === eq.gun);
    const gunTint = resolveSkinTint(
      eq.gun,
      parseHexColor(WEAPON_SPECS[this.loadout.weaponId]?.color, 0x334155)
    );
    this.weaponBundle.setWeapon(
      this.loadout.weaponId,
      this.loadout.attachments,
      gunTint,
      gunSpec?.accentHex ?? null,
      gunSpec?.rarity === 'Mythic' || gunSpec?.rarity === 'Conqueror' ? gunSpec.accentHex : null,
      eq.gun
    );

    const cSpec = CREATURE_CATALOG.find((c) => c.id === this.loadout.creatureId) ?? CREATURE_CATALOG[0];
    const effectiveArch =
      this.state.sourceType !== 'custom'
        ? getCreatureGlbArchetype(this.loadout.creatureId)
        : this.activeArchetype;
    const hasXSuit = Boolean(eq.xsuit && eq.xsuit !== 'xsuit_none');
    const bagSkin = ALL_SKIN_CATALOG.find((s) => s.id === eq.bag);
    this.gearBundle.setGear({
      helmetLevel: this.loadout.helmetLevel ?? 0,
      bagLevel: this.loadout.bagLevel ?? 0,
      helmetHex: resolveSkinTint(eq.helmet, 0x374151),
      capHex: resolveSkinTint(eq.cap, cSpec.primaryHex),
      bagHex: resolveSkinTint(eq.bag, 0x334155),
      accentHex: hasXSuit ? 0xe6b85c : cSpec.accentHex,
      showCap: false,
      spetsnaz: (this.loadout.helmetLevel ?? 0) >= 3,
      strapHex: bagSkin && eq.bag !== 'bag_ranger' ? bagSkin.primaryHex : 0x0c5b91,
      showStraps: (this.loadout.bagLevel ?? 0) > 0 || hasXSuit,
      fitHumanGlb: effectiveArch === 'soldier' || effectiveArch === 'xbot',
    });

    this.cosmeticRig.updateLook(
      this.loadout.creatureId,
      this.loadout.equippedSkins,
      this.loadout.xSuitLevel ?? 1,
      this.loadout.faceDataUrl,
      this.activeArchetype
    );

    if (this.state.sourceType === 'sample') {
      if (shouldUseBuiltinRealisticRig(this.loadout.creatureId, this.loadout.equippedSkins?.xsuit)) {
        this.root.visible = false;
        return;
      }
      const targetArchetype = getCreatureGlbArchetype(this.loadout.creatureId);
      if (targetArchetype !== this.activeArchetype || !this.activeModel) {
        if (cachedTemplates[targetArchetype]) {
          this.ensurePresetCreatureGlb(this.loadout.creatureId);
        } else {
          void preloadAllGlbTemplates(targetArchetype);
        }
      } else if (
        this.activeModel &&
        (prevCreature !== this.loadout.creatureId || next.equippedSkins || next.skinId || next.xSuitLevel !== undefined)
      ) {
        cloneAndStyleMaterials(this.activeModel, targetArchetype, this.loadout.creatureId, this.loadout.equippedSkins);
      }
      this.root.visible = this.hasActiveModel();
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
            if (sourceType === 'sample') {
              std.side = THREE.FrontSide;
              if (std.normalScale) {
                std.normalScale.set(
                  THREE.MathUtils.clamp(std.normalScale.x, -0.72, 0.72),
                  THREE.MathUtils.clamp(std.normalScale.y, -0.72, 0.72)
                );
              }
            }
            std.envMapIntensity = sourceType === 'sample' ? Math.min(std.envMapIntensity ?? 0.65, 0.75) : Math.max(std.envMapIntensity ?? 1, 0.9);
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
      this.bones.head.add(this.gearBundle.headAnchor);
      this.bones.head.add(this.cosmeticRig.headMount);
      setAttachmentInverseBoneScale(this.bones.head, this.gearBundle.headAnchor, this.root);
      setAttachmentInverseBoneScale(this.bones.head, this.cosmeticRig.headMount, this.root);
    }
    if (this.bones.spine) {
      this.bones.spine.add(this.gearBundle.backAnchor);
      this.bones.spine.add(this.cosmeticRig.spineMount);
      setAttachmentInverseBoneScale(this.bones.spine, this.gearBundle.backAnchor, this.root);
      setAttachmentInverseBoneScale(this.bones.spine, this.cosmeticRig.spineMount, this.root);
    }
    this.activeArchetype = archetype;
    const eqSync = normalizeEquippedSkins(this.loadout.equippedSkins);
    const cSpecSync = CREATURE_CATALOG.find((c) => c.id === this.loadout.creatureId) ?? CREATURE_CATALOG[0];
    const hasXSuitSync = Boolean(eqSync.xsuit && eqSync.xsuit !== 'xsuit_none');
    const bagSkinSync = ALL_SKIN_CATALOG.find((s) => s.id === eqSync.bag);
    const gunSpecSync = ALL_SKIN_CATALOG.find((s) => s.id === eqSync.gun);
    this.weaponBundle.setWeapon(
      this.loadout.weaponId,
      this.loadout.attachments,
      resolveSkinTint(eqSync.gun, parseHexColor(WEAPON_SPECS[this.loadout.weaponId]?.color, 0x334155)),
      gunSpecSync?.accentHex ?? null,
      gunSpecSync?.rarity === 'Mythic' || gunSpecSync?.rarity === 'Conqueror' ? gunSpecSync.accentHex : null,
      eqSync.gun
    );
    this.gearBundle.setGear({
      helmetLevel: this.loadout.helmetLevel ?? 0,
      bagLevel: this.loadout.bagLevel ?? 0,
      helmetHex: resolveSkinTint(eqSync.helmet, 0x374151),
      capHex: resolveSkinTint(eqSync.cap, cSpecSync.primaryHex),
      bagHex: resolveSkinTint(eqSync.bag, 0x334155),
      accentHex: hasXSuitSync ? 0xe6b85c : cSpecSync.accentHex,
      showCap: false,
      spetsnaz: (this.loadout.helmetLevel ?? 0) >= 3,
      strapHex: bagSkinSync && eqSync.bag !== 'bag_ranger' ? bagSkinSync.primaryHex : 0x0c5b91,
      showStraps: (this.loadout.bagLevel ?? 0) > 0 || hasXSuitSync,
      fitHumanGlb: archetype === 'soldier' || archetype === 'xbot',
    });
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
    if (!this.hasActiveModel() || !this.activeModel) {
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
    } else if ((u.vaultProgress ?? -1) >= 0 && (u.vaultProgress ?? -1) <= 1) {
      // Smooth athletic idle/drive transition while custom vault bones animate the sill climb
      desiredRole = this.actions.idle ? 'idle' : 'walk';
      targetScale = 0.25;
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
    if (this.bones.hips && !u.activeEmote) {
      this.bones.hips.position.x = this.bones.hipsBindX;
      this.bones.hips.position.z = this.bones.hipsBindZ;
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
    } else if ((u.vaultProgress ?? -1) >= 0 && (u.vaultProgress ?? -1) <= 1) {
      // Smooth human parkour vault lean & side hip twist through the open window frame (no clipping into header!)
      const vp = THREE.MathUtils.clamp(u.vaultProgress ?? 0, 0, 1);
      const isWin = u.vaultKind !== 'wall';
      const arc = Math.sin(vp * Math.PI);
      const twist = isWin ? Math.sin(THREE.MathUtils.clamp((vp - 0.18) / 0.64, 0, 1) * Math.PI) : 0;
      this.leanPivot.rotation.set(arc * (isWin ? 0.56 : 0.44), twist * 0.28, twist * 0.18);
      this.leanPivot.position.set(0, -arc * (isWin ? 0.24 : 0.12), arc * 0.08);
      this.leanPivot.scale.set(1, 1 - arc * (isWin ? 0.14 : 0.08), 1);
    } else if (u.airborne) {
      this.leanPivot.rotation.set(0.08, 0, u.peekLean * 0.14);
      this.leanPivot.position.set(-u.peekLean * 0.06, 0.08, 0);
      this.leanPivot.scale.set(1, 1, 1);
    } else if (u.posture === 'crouch') {
      this.leanPivot.rotation.set(0.12 + landingCompression * 0.12, 0, u.peekLean * 0.22);
      this.leanPivot.position.set(-u.peekLean * 0.06, -0.14 - landingCompression * 0.06, 0);
      this.leanPivot.scale.set(1, 0.78, 1);
    } else if (u.activeEmote) {
      applyEmotePivotTransform(this.leanPivot, u.activeEmote, u.emotePhaseSec ?? 0, Boolean(this.actions.dance));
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
      vaultProgress: u.vaultProgress,
      vaultKind: u.vaultKind,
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
