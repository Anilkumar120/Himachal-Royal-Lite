import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import {
  AIRSTRIP_CENTER_X,
  AIRSTRIP_ELEVATION,
  AIRSTRIP_END_Z,
  AIRSTRIP_PLANE_Z,
  PARACHUTE_AUTO_OPEN_WORLD_AGL,
  SKY_DISPLAY_MAX_ALT_M,
  SKY_WORLD_CEILING_AGL,
  WATER_LEVEL,
  createPlaneRoute,
  evaluatePlaneTransform,
  PLANE_FLIGHT_METERS,
  getDistrictAt,
  groundHeightAt,
  riverCenterXAtZ,
  surfaceHeightAt,
  type PlaneRouteSpec,
} from '../shared/terrainMath.ts';
import {
  buildFallbackWeather,
  refreshWeatherClock,
  type LiveWeatherState,
} from '../shared/weather.ts';
import {
  ALL_SKIN_CATALOG,
  ALL_WEAPON_IDS,
  ATTACHMENT_CATALOG,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_ATTACHMENTS,
  DEFAULT_EQUIPPED_SKINS,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_VEHICLE_SKIN,
  EMOTE_CATALOG,
  getAttachmentSpec,
  getMatchTierForLevel,
  HIMACHAL_DROP_ZONES,
  isShotgunCategory,
  isSniperCategory,
  MATCH_MODES,
  normalizeEquippedSkins,
  PLANE_DURATION_SEC,
  PLANE_JUMP_LOCK_SEC,
  PRIMARY_WEAPON_IDS,
  RECALL_TOWERS,
  SCOPE_MAGNIFICATIONS,
  SIDEARM_WEAPON_IDS,
  VEHICLE_SPEC_MAP,
  WEAPON_SPECS,
  XSUIT_CATALOG,
  ZONE_SCHEDULE_10MIN,
  type ActiveWeaponSlot,
  type AirDropState,
  type AttachmentId,
  type AttachmentSlot,
  type CreatureId,
  type DoorSyncState,
  type EmoteId,
  type EquippedAttachments,
  type EquippedSkins,
  type EquippedWeaponSlots,
  type FootprintRadarItem,
  type GameModeVariant,
  type GameSettings,
  type HimachalDistrict,
  type IndoorSpot,
  type KillEffectEvent,
  type KillFeedItem,
  type LobbyPartyMember,
  type LobbyThemeId,
  type LootKind,
  type LootNodeState,
  type MatchEndResult,
  type MatchModeId,
  type MatchPhase,
  type MatchWinnerMember,
  type PetId,
  type PetVariantId,
  type PlayerPosture,
  type QualityTier,
  type RecallTowerState,
  type RedZoneState,
  type RemoteActorState,
  type RoomSnapshot,
  type ScopeMagnification,
  type ScopeSensitivityMap,
  type TacticalMarker,
  type VehicleKind,
  type VehicleState,
  type VibrationSettings,
  type WeaponId,
  type WeaponSpec,
} from '../shared/types.ts';
import { gameAudio } from './audio.ts';
import {
  createAirDropGroup,
  createAnimalRig,
  createCargoPlaneGroup,
  createOperatorRig,
  createPetRig,
  createVehicleGroup,
  type AirDropRig,
  type AnimalRig,
  type CharacterRig,
  type PetRig,
} from './characters.ts';
import {
  getCreatureGlbArchetype,
  getPetGlbArchetype,
  GlbBotAnimator,
  GlbCharacterController,
  GlbPetAnimator,
  hasCachedPetGlbTemplate,
  hasCachedSampleGltfTemplate,
  onGlbTemplatesReady,
  preloadAllGlbTemplates,
  shouldUseBuiltinRealisticRig,
  type GlbAvatarState,
} from './glbCharacter.ts';
import { getVehicleSeatLocalOffsets, type VehicleRig } from './vehicles.ts';
import {
  buildHimachalLandmarks,
  getFloorPadHeightAt,
  type ColliderBox,
  type InteractiveDoor,
  type WalkableFloorPad,
  type WorldDecorations,
} from './landmarks.ts';
import {
  findClimbableWallAhead,
  findOpenRescuePosition,
  findVaultableWindowAhead,
  getClimbableSurfaceHeightAt,
  getRockSurfaceHeightAt,
  hasLineOfSight as sharedHasLineOfSight,
  moveWithCollisions as sharedMoveWithCollisions,
  raycastWorldObstacle as sharedRaycastWorldObstacle,
  resolveEntityCollisions as sharedResolveEntityCollisions,
} from '../shared/worldColliders.ts';
import { resolveCombatDamage } from '../shared/combat.ts';
import { createProceduralTextures, type ProceduralTextureSet } from './textures.ts';
import {
  createBalancedStudioEnvScene,
  createLobbyEnvironment,
  type LobbyEnvironmentRig,
  type LobbyStageMode,
} from './lobbyThemes.ts';
import {
  createXSuitStageVfx,
  type XSuitStageVfxRig,
  type XSuitVfxBurstKind,
} from './xsuitVfx.ts';
import {
  buildRewardModel3D,
  disposeObject3D,
  type BuiltRewardModel,
  type RewardVisualSpec,
} from './rewardPreview3d.ts';

export type FireMode = 'auto' | 'single' | 'burst';

export interface HudSnapshot {
  mapName: 'Himachal Pradesh';
  modeVariant: GameModeVariant;
  fps: number;
  perspective: 'tpp' | 'fpp';
  activeScope: ScopeMagnification;
  cantedActive: boolean;
  tdmBlueScore: number;
  tdmRedScore: number;
  tdmRespawnSec: number;
  lastTrainingHitDmg: number | null;
  markers: TacticalMarker[];
  sliding: boolean;
  autoSprinting: boolean;
  matchPhase: MatchPhase;
  phaseCountdownSec: number;
  planeProgress: number;
  planeDistanceM: number;
  planeJumpUnlockSec: number;
  playersInPlane: number;
  inPlane: boolean;
  freefalling: boolean;
  canOpenParachute: boolean;
  skydivingSpeedKmh: number;
  skydivingPitchMode: 'dive' | 'glide' | 'chute_dive' | 'chute_glide' | 'flare';
  posture: PlayerPosture;
  planeX: number;
  planeZ: number;
  planeYaw: number;
  planeStartX: number;
  planeStartZ: number;
  planeEndX: number;
  planeEndZ: number;
  hp: number;
  armor: number;
  aliveCount: number;
  totalCount: number;
  kills: number;
  damageDealt: number;
  weapon: WeaponId;
  weaponSlots: EquippedWeaponSlots;
  activeSlot: ActiveWeaponSlot;
  armedWeapon: WeaponId | null;
  ammoInMag: number;
  reserveAmmo: number;
  medkits: number;
  firstAids: number;
  bandages: number;
  coolDrinks: number;
  painkillers: number;
  boost: number;
  vestLevel: number;
  helmetLevel: number;
  helmetHp: number;
  bagLevel: number;
  hasScope4x: boolean;
  hasComp: boolean;
  hasExtMag: boolean;
  fragCount: number;
  smokeCount: number;
  molotovCount: number;
  activeEmote: EmoteId | null;
  reloading: boolean;
  fireMode: FireMode;
  canSwitchFireMode: boolean;
  scoped: boolean;
  peekLean: number;
  knocked: boolean;
  bleedHp: number;
  reviveProgress: number;
  nearbyKnockedTeammate: { id: string; name: string } | null;
  parachuting: boolean;
  parachuteAltM: number;
  inVehicle: VehicleState | null;
  nearbyVehicle: VehicleState | null;
  nearbyDoor: { id: string; open: boolean } | null;
  canVaultWindow: boolean;
  canClimbWall: boolean;
  vehicleSpeedKmh: number;
  vehicleGear: 'R' | 'N' | '1' | '2' | '3' | '4' | '5';
  vehicleSeatIndex: number;
  nearFuelStation: boolean;
  isSwimming: boolean;
  jerryCans: number;
  repairKits: number;
  attachments: EquippedAttachments;
  availableAttachments: AttachmentId[];
  district: HimachalDistrict;
  matchMode: MatchModeId;
  playerLevel: number;
  matchTierName: string;
  zoneStage: 1 | 2 | 3 | 4;
  remainingSec: number;
  outsideZoneWarning: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  nextZoneX: number;
  nextZoneZ: number;
  nextZoneRadius: number;
  airdrops: AirDropState[];
  redZone: RedZoneState;
  nearbyAirDrop: AirDropState | null;
  nearbyFootprints: FootprintRadarItem[];
  lastKillEvent: KillEffectEvent | null;
  damageFlashSec: number;
  damageIndicatorAngleRad: number;
  hitmarker: 'none' | 'body' | 'head';
  nearbyLoot: LootNodeState | null;
  pointerLocked: boolean;
  squadmates: Array<{
    id: string;
    name: string;
    hp: number;
    alive: boolean;
    knocked: boolean;
    bleedHp: number;
    squadNumber?: number;
  }>;
  actorsForMinimap: Array<{
    x: number;
    z: number;
    alive: boolean;
    isTeammate: boolean;
    knocked: boolean;
    squadNumber?: number;
  }>;
  isJumpLeader?: boolean;
  followingJumpLeader?: boolean;
  jumpLeaderName?: string | null;
  syncWaitingForParty?: boolean;
  eliminated?: boolean;
  spectating?: boolean;
  spectateTargetId?: string | null;
  spectateTargetName?: string | null;
  spectateTargetHp?: number;
  spectateTargetArmor?: number;
  spectateTargetKills?: number;
  aliveTeammatesCount?: number;
  deadRecallableTeammatesCount?: number;
  canBeRecalled?: boolean;
  recalledNotice?: string | null;
  recallWindowOpen?: boolean;
  recallTowers?: RecallTowerState[];
  nearbyRecallTower?: RecallTowerState | null;
  weather: LiveWeatherState;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onKillFeed: (item: KillFeedItem) => void;
  onMatchEnd: (result: MatchEndResult) => void;
  onPauseRequest: () => void;
  onMapToggle?: () => void;
  onRenderError?: (message: string) => void;
  onGlbAvatarChange?: (state: GlbAvatarState) => void;
  sendWsMessage?: (payload: Record<string, unknown>) => void;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SparkBurst {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface BloodBurst {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  active: boolean;
}

interface DustPuff {
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
  maxOpacity: number;
  active: boolean;
}

interface ActiveGrenade {
  kind: 'frag' | 'smoke' | 'molotov';
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fuseSec: number;
}

interface ActiveFirePool {
  x: number;
  y: number;
  z: number;
  radius: number;
  lifeSec: number;
  tickAccumSec: number;
  puffAccumSec: number;
  ring: THREE.Mesh;
  coreLight: THREE.PointLight;
}

interface ActiveExplosionEffect {
  group: THREE.Group;
  core: THREE.Sprite;
  shockwave: THREE.Mesh;
  life: number;
  maxLife: number;
  kind: 'frag' | 'artillery';
}

interface LocalBotState extends RemoteActorState {
  freefalling?: boolean;
  targetX: number;
  targetZ: number;
  fireCooldownMs: number;
  botJumpProgress: number;
  zoneDmgAccum: number;
  stuckSec: number;
  healCdSec?: number;
  damageDealt?: number;
  campSpot?: IndoorSpot | null;
  campTimerSec?: number;
  lastAttackerWeapon?: string;
  lastAttackerIsPlayer?: boolean;
  lastAttackerBot?: LocalBotState;
  cachedEnemyId?: string | null;
  cachedHasLos?: boolean;
  cachedPlayerLos?: boolean;
}

interface PooledRigSlot {
  rig: CharacterRig;
  glbBot?: GlbBotAnimator | null;
  glbCreatureId?: CreatureId;
  glbOutfitSkin?: string;
  lastGlbAppKey?: string;
  assignedActorId: string | null;
  curX: number;
  curY: number;
  curZ: number;
  curYaw: number;
  lastParachute?: boolean;
  lastFreefall?: boolean;
  lastKnock?: boolean;
  lastPosture?: PlayerPosture;
  lastPeek?: number;
  lastTeamKey?: number;
  animAccum?: number;
}

interface DyingGhostSlot {
  id: string;
  rig: CharacterRig;
  glbBot: GlbBotAnimator | null;
  glbCreatureId?: CreatureId;
  glbOutfitSkin?: string;
  progress: number;
  holdSec: number;
  active: boolean;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  floorY: number;
  life: number;
  active: boolean;
}

const MAX_ACTIVE_RIGS = 22;
const MATCH_DURATION_SEC = 840;
const WARMUP_SEC = 45;
const BOARDING_SEC = 10;
const PLANE_SEC = PLANE_DURATION_SEC;
const _upVec = new THREE.Vector3(0, 1, 0);

export type LobbyCameraFocus = 'hero' | 'face' | 'weapon' | 'car' | 'pet' | 'wide';

export interface LobbyDisplayFlags {
  hideHelmet?: boolean;
  hideBag?: boolean;
  hideWeapon?: boolean;
  hidePet?: boolean;
  hideVehicle?: boolean;
}

export interface LobbyPreviewOverrides {
  creatureId?: CreatureId;
  equippedSkins?: Partial<EquippedSkins>;
  xSuitLevel?: number;
  petId?: PetId;
  petVariant?: PetVariantId;
  weaponId?: WeaponId;
  itemSpec?: RewardVisualSpec | null;
  accentHex?: string;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayOrig = new THREE.Vector3();
const _lobbyRaycaster = new THREE.Raycaster();
const _lobbyPointerNdc = new THREE.Vector2();
const _dayFog = new THREE.Color();
const _daySunCol = new THREE.Color();
const _dayHemiSky = new THREE.Color();
const _nightHemiSky = new THREE.Color(0x2d4878);
const _dayHemiGround = new THREE.Color(0x3f3829);
const _nightHemiGround = new THREE.Color(0x141a24);

function isSoftwareRendererContext(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render|Subzero/i.test(gpu)) {
      return true;
    }
    return typeof navigator !== 'undefined' && Boolean(navigator.webdriver);
  } catch {
    return false;
  }
}

const BGMI_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uStyle: { value: 0 }, // 0=classic, 1=colorful, 2=realistic, 3=soft, 4=movie
    uColorblind: { value: 0 }, // 0=normal, 1=deutan, 2=protan, 3=tritan
    uBrightness: { value: 1.0 },
    uVignette: { value: 0.1 },
    uSharpen: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uStyle;
    uniform float uColorblind;
    uniform float uBrightness;
    uniform float uVignette;
    uniform float uSharpen;
    varying vec2 vUv;

    vec3 applyColorblind(vec3 c, float mode) {
      if (mode < 0.5) return c;
      if (mode < 1.5) {
        // Deuteranopia-friendly contrast shift
        return vec3(
          c.r * 0.80 + c.g * 0.20,
          c.r * 0.26 + c.g * 0.74,
          c.b * 0.94 + c.g * 0.06
        );
      }
      if (mode < 2.5) {
        // Protanopia-friendly shift
        return vec3(
          c.r * 0.62 + c.g * 0.38,
          c.r * 0.34 + c.g * 0.66,
          c.b * 0.90 + c.r * 0.10
        );
      }
      // Tritanopia-friendly shift
      return vec3(
        c.r * 0.95 + c.g * 0.05,
        c.g * 0.62 + c.b * 0.38,
        c.g * 0.34 + c.b * 0.66
      );
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      if (uSharpen > 0.001) {
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        col = max(vec3(0.0), col + (col - blur) * uSharpen);
      }

      col *= uBrightness;

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      if (uStyle > 0.5 && uStyle < 1.5) {
        // Colorful: BGMI vivid greens & skies
        col = mix(vec3(luma), col, 1.24);
        col = (col - 0.5) * 1.06 + 0.5;
      } else if (uStyle >= 1.5 && uStyle < 2.5) {
        // Realistic: grounded contrast + subtle cool shadow depth
        col = mix(vec3(luma), col, 1.04);
        col = col * col * (3.0 - 2.0 * col) * 0.22 + col * 0.78;
        col += vec3(-0.008, 0.0, 0.012) * (1.0 - clamp(luma * 1.4, 0.0, 1.0));
      } else if (uStyle >= 2.5 && uStyle < 3.5) {
        // Soft: smooth highlight rolloff
        col = mix(vec3(luma), col, 0.92);
        col = (col - 0.5) * 0.94 + 0.505;
      } else if (uStyle >= 3.5) {
        // Movie: dramatic filmic split-tone
        col = mix(vec3(luma), col, 1.08);
        col = (col - 0.5) * 1.12 + 0.5;
        col += mix(vec3(-0.012, 0.004, 0.018), vec3(0.022, 0.010, -0.008), clamp(luma, 0.0, 1.0));
      } else {
        // Classic: crisp tactical visibility
        col = mix(vec3(luma), col, 1.07);
        col = (col - 0.5) * 1.03 + 0.5;
      }

      col = applyColorblind(clamp(col, 0.0, 1.5), uColorblind);

      if (uVignette > 0.001) {
        vec2 dv = vUv - 0.5;
        float vig = smoothstep(0.32, 0.95, dot(dv, dv));
        col *= 1.0 - vig * uVignette;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl = false;
  private isMobileDevice = false;
  private adaptiveRenderScale = 1;
  private adaptiveDisableBloom = false;
  private lowFpsAccumSec = 0;
  private highFpsAccumSec = 0;
  private shadowFrameCounter = 0;
  private lastWeatherKey = '';
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;
  private resizeTimerId: number | null = null;
  private loopTickFn: (() => void) | null = null;
  private settings: GameSettings;

  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private composerEnabled = false;
  private currentShadowSize = 1536;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private decorations!: WorldDecorations;
  private colliders: ColliderBox[] = [];
  private floorPads: WalkableFloorPad[] = [];
  private fuelStations: Array<{ x: number; z: number }> = [];
  private doors: InteractiveDoor[] = [];
  private doorMap = new Map<string, InteractiveDoor>();
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private muzzlePointLight: THREE.PointLight | null = null;

  private cargoPlaneGroup!: THREE.Group;
  private cargoPropellers: THREE.Object3D[] = [];
  private setCargoPlaneSkin: ((skinId?: string) => void) | null = null;
  private setCargoPlaneRampOpen: ((open: boolean) => void) | null = null;
  private updateCargoPlaneKinematics:
    | ((
        dt: number,
        boardingDoorOpen: boolean,
        rampOpen: boolean,
        gearDeploy: number,
        wheelSpinRad: number
      ) => void)
    | null = null;
  private boardingStairRig: THREE.Group | null = null;
  private boardingStairTreads: THREE.Mesh[] = [];
  private lastBoardingAudioStage: 'none' | 'boarding' | 'takeoff' | 'jump_zone' = 'none';
  private skyDomeMesh: THREE.Mesh | null = null;
  private distantMountainMesh: THREE.Mesh | null = null;
  private distantMountainUniforms: {
    uSunDir: { value: THREE.Vector3 };
    uFogColor: { value: THREE.Color };
    uNightMix: { value: number };
    uOvercast: { value: number };
    uTwilight: { value: number };
  } | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private terrainMesh!: THREE.Mesh;
  private terrainHeights: Float32Array | null = null;
  private terrainSegs = 128;
  private readonly terrainSize = 720;
  private waterMesh!: THREE.Mesh;
  private zoneMesh!: THREE.Mesh;
  private nextZoneMesh!: THREE.Mesh;
  private redZoneMesh!: THREE.Mesh;
  private muzzleFlash!: THREE.Group;
  private muzzleFlashSprite!: THREE.Sprite;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions!: Float32Array;
  private skyWindLines: THREE.LineSegments | null = null;
  private skyWindPositions!: Float32Array;
  private liveWeather: LiveWeatherState = buildFallbackWeather('Shimla');
  private nightMixCur = 0;
  private overcastCur = 0;
  private fogDensityCur = 0.00082;
  private fogColorCur = new THREE.Color(0xc4ddf0);
  private lightningFlash = 0;
  private weatherClockAccum = 0;
  private skyDirVec = new THREE.Vector3(0.45, 0.72, 0.45).normalize();

  private localRig!: CharacterRig;
  private glbController: GlbCharacterController | null = null;
  private unsubGlbReady: (() => void) | null = null;
  private lobbyGarageRig: VehicleRig | null = null;
  private lobbyGarageKind: VehicleKind | null = null;
  private lobbyShowcaseGroup?: THREE.Group;
  private lobbyEnv: LobbyEnvironmentRig | null = null;
  private lobbyLegacyProps: THREE.Object3D[] = [];
  private wasOpaqueLobby = false;
  private lastOpaqueSceneChildCount = -1;
  private hiddenForOpaqueLobby = new Map<THREE.Object3D, boolean>();
  private lobbyTheme: LobbyThemeId = 'golden_waterfall';
  private lobbyStageMode: LobbyStageMode = 'lobby';
  private lobbyDrawerOffset = 0;
  private lobbyZoomFactor = 1;
  private lastViewOffsetKey = '';
  private lobbyParkedVehicleRig: VehicleRig | null = null;
  private lobbyParkedVehicleKind: VehicleKind = 'coupe_rb';
  private lobbyParkedVehicleSkin = 'veh_silver_spyder';
  private lobbyXSuitVfx: XSuitStageVfxRig | null = null;
  private lobbyXSuitVfxKey = '';
  private lobbyXSuitVfxBurstUntil = 0;
  private lobbyInspectGroup: THREE.Group | null = null;
  private lobbyInspectModel: BuiltRewardModel | null = null;
  private lobbyInspectKey = '';
  private lobbyDisplayFlags: LobbyDisplayFlags = {};
  private lobbyPreview: LobbyPreviewOverrides | null = null;
  private lobbyRimLight: THREE.PointLight | null = null;
  private lobbyCampFireLight: THREE.PointLight | null = null;
  private lobbyGoldEdgeMat: THREE.MeshStandardMaterial | null = null;
  private lobbyAuraRing: THREE.Mesh | null = null;
  private lobbyAuraMat: THREE.MeshBasicMaterial | null = null;
  private lobbyAuraOrbs: THREE.Points | null = null;
  private lobbyAuraOrbsMat: THREE.PointsMaterial | null = null;
  private xSuitLevels: Record<string, number> = {};
  private hasAppliedInitialAppearance = false;
  private victoryPodiumGroup: THREE.Group | null = null;
  private victoryStatueGroup: THREE.Group | null = null;
  private victoryActive = false;
  private victoryAnchor = { x: 0, y: 0, z: -12 };
  private lobbyStage: 'splash' | 'login' | 'lobby' = 'splash';
  private lobbyYaw = 0.22;
  private lobbyYawTarget = 0.22;
  private lobbyCarHeadlightsOn = false;
  private lobbyFocus: LobbyCameraFocus = 'hero';
  private lobbyHoverTarget: 'none' | 'hero' | 'pet' = 'none';
  private lastHoverCastMs = 0;
  private lobbyPetAnimUntil = 0;
  private lobbyPetAction: 'jump' | 'dance' | 'love' = 'jump';
  private lobbyCamState = {
    dist: 3.15,
    height: 1.44,
    camXOff: -0.08,
    lookXOff: 0.04,
    lookYOff: 1.04,
    fov: 50,
    parallaxX: 0,
    parallaxY: 0,
    heroScale: 1,
    spinOffset: 0,
    petJumpY: 0,
    petScale: 1,
    rimIntensity: 0.95,
    goldEmissive: 0.18,
  };
  private weaponSpringState = {
    drawDrop: 0,
    drawTilt: 0,
    recoilZ: 0,
    recoilPitch: 0,
    inspectTilt: 0,
  };
  private lobbyPetRig: PetRig | null = null;
  private lobbyPetPreviewKey = '';
  private inGamePetRig: PetRig | null = null;
  private localPet: PetId = 'bastet_cat';
  private localPetVariant: PetVariantId = 'default';
  private lobbyPartyMembersCache: LobbyPartyMember[] = [];
  private lobbyLocalMemberId = '';
  private lobbyPartySlots: Array<{
    memberId: string;
    creatureId: CreatureId;
    outfitSkin: string;
    weaponId: WeaponId;
    rig: CharacterRig;
    glbBot: GlbBotAnimator | null;
    activeEmote: EmoteId | null;
    emoteRemainSec: number;
    emoteElapsedSec: number;
  }> = [];
  private animalAccum = 0;
  private jumpLeaderId: string | null = null;
  private followingJumpLeader = false;
  private rigPool: PooledRigSlot[] = [];
  private dyingGhosts: DyingGhostSlot[] = [];
  private lastAliveMap = new Map<string, RemoteActorState>();
  private _nearestSortBuf: Array<{ actor: RemoteActorState; distSq: number }> = [];
  private _nearestSortPool: Array<{ actor: RemoteActorState; distSq: number }> = [];
  private readonly _aliveIdsNow = new Set<string>();
  private readonly _activeRigIdsNow = new Set<string>();
  private readonly _activeGunfireIds = new Set<string>();
  private readonly _rigByActorId = new Map<string, PooledRigSlot>();
  private readonly _teammateSlotMap = new Map<string, number>();
  private readonly _camFrustum = new THREE.Frustum();
  private readonly _frustumMat = new THREE.Matrix4();
  private readonly _frustumPt = new THREE.Vector3();
  private _rigFrameCounter = 0;
  private _interactScanAccum = 0;
  private vehicleMeshes = new Map<
    string,
    { rig: VehicleRig; state: VehicleState; speed: number; steer: number; flyAltVel: number }
  >();
  private airDropRigs = new Map<string, { state: AirDropState; rig: AirDropRig }>();
  private animals: AnimalRig[] = [];
  private lootMeshes = new Map<string, { group: THREE.Group; data: LootNodeState }>();
  private deathBoxCoords = new Map<string, { x: number; y: number; z: number }>();
  private deathBoxSmokeAccum = 0;
  private tracers: TracerBeam[] = [];
  private sparks: SparkBurst[] = [];
  private bloodSparks: BloodBurst[] = [];
  private shellCasings: ShellCasing[] = [];
  private dustPuffs: DustPuff[] = [];
  private bloodPools: THREE.Mesh[] = [];
  private killWaves: Array<{ group: THREE.Group; core: THREE.Sprite; ring: THREE.Mesh; life: number; maxLife: number }> = [];
  private activeGrenades: ActiveGrenade[] = [];
  private activeFirePools: ActiveFirePool[] = [];
  private activeEffects: ActiveExplosionEffect[] = [];
  private localDeathProgress = 0;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private lastRenderMs = performance.now();
  private elapsedSec = 0;
  private matchElapsedSec = 0;
  private suddenDeathTimerSec = 0;
  private zoneClockSec = 0;
  private zeroZoneTimerSec = 0;
  private lastAliveCountTrack = 100;
  private lastElimElapsedSec = 0;
  private matchEndDispatched = false;
  private botAiTick = 0;
  private radarSyncAccum = 0;
  private hudSyncAccum = 0;
  private netSyncAccum = 0;
  private actorSepAccum = 0;
  private dustPoolCursor = 0;
  private hitstopSec = 0;
  private cameraShake = 0;
  private outsideZoneAccum = 0;

  public mode: 'title' | 'playing' | 'paused' | 'ended' = 'title';
  private modeVariant: GameModeVariant = 'classic';
  private perspective: 'tpp' | 'fpp' = 'tpp';
  private activeScope: ScopeMagnification = 'iron';
  private cantedActive = false;
  private tdmBlueScore = 0;
  private tdmRedScore = 0;
  private tdmRespawnSec = 0;
  private tdmArenaCenter = { x: -176, z: 36 };
  private tdmRespawnQueue: Array<{ bot: LocalBotState; timerSec: number }> = [];
  private lastTrainingHitDmg: number | null = null;
  private markers: TacticalMarker[] = [];
  private trainingDummies: Array<{
    id: string;
    group: THREE.Group;
    homeX: number;
    baseZ: number;
    moving: boolean;
    phase: number;
  }> = [];
  private trainingProps: THREE.Group[] = [];
  private previewRenderTarget: THREE.WebGLRenderTarget | null = null;
  private previewCamera: THREE.PerspectiveCamera | null = null;
  private mapPreviewCache = new Map<string, string>();
  private slideTimerSec = 0;
  private autoSprinting = false;
  private boostHeld = false;
  private currentFps = 60;
  private fpsFrames = 0;
  private fpsAccumSec = 0;
  private lastGyroBeta: number | null = null;
  private lastGyroGamma: number | null = null;
  private pendingReleaseFire = false;
  private continuousHealAccum = 0;
  private matchMode: MatchModeId = 'squad';
  private localLevel = 1;
  private matchTierName = getMatchTierForLevel(1).name;
  private localEquippedSkins: EquippedSkins = { ...DEFAULT_EQUIPPED_SKINS };
  private matchPhase: MatchPhase = 'warmup';
  private phaseTimerSec = WARMUP_SEC;
  private planeProgress = 0;
  private planeRouteSpec: PlaneRouteSpec = createPlaneRoute();
  private planeStartX = -220;
  private planeStartZ = 220;
  private planeEndX = 220;
  private planeEndZ = -220;
  private planeX = -220;
  private planeY = 112;
  private planeZ = 220;
  private planeRenderX = -220;
  private planeRenderZ = 220;
  private planeContrailAccum = 0;
  private planeYaw = 0;
  private planePitch = 0;
  private planeRoll = 0;
  private planeApproachFactor = 1;
  private playersInPlane = 0;
  private inPlane = false;
  private localJumpedFromPlane = false;
  private planeEnteredAtSec = -10;
  private lastPlaneJumpMs = 0;
  private freefalling = false;

  private isOffline = true;
  private localPlayerId = 'local_player';
  private localTeamId = 'team_player';
  private localName = 'PahadiScout';
  private localSkin = 'default';
  private localCreature: CreatureId = 'commando';
  private localFaceDataUrl: string | undefined;

  // Player & Vehicle Physics State
  private px = 0;
  private py = 8;
  private visualPy = 8;
  private pz = -12;
  private vy = 0;
  private groundVx = 0;
  private groundVz = 0;
  private sprintDustAccum = 0;
  private horizVx = 0;
  private horizVz = 0;
  private landingRollVx = 0;
  private landingRollVz = 0;
  private freefallDiveFactor = 0;
  private skySteerBank = 0;
  private chuteOpenSec = 0;
  private skydivingSpeedKmh = 0;
  private skydivingPitchMode: 'dive' | 'glide' | 'chute_dive' | 'chute_glide' | 'flare' = 'glide';
  private yaw = 0;
  private pitch = -0.18;
  private parachuting = false;
  private wasAirborne = false;
  private landingImpactSec = 0;
  private landingFlipSec = 0;
  private posture: PlayerPosture = 'stand';
  private isSwimming = false;
  private activeVehicleId: string | null = null;
  private activeSeatIndex = 0;
  private vehicleSpeed = 0;
  private vehicleSteer = 0;
  private vehicleFlyAltVel = 0;
  private hp = 100;
  private armor = 30;
  private kills = 0;
  private localDamageDealt = 0;
  private alive = true;
  private knocked = false;
  private bleedHp = 100;
  private reviveTargetId: string | null = null;
  private reviveProgress = 0;

  // Peek Lean (-1 Left, 0 Center, +1 Right)
  private targetPeekLean = 0;
  private peekLean = 0;

  // Weapons, Bags, Attachments & Grenades
  private weapon: WeaponId = 'm416lite';
  private weaponSlots: EquippedWeaponSlots = { slot1: null, slot2: null, slot3: null };
  private activeSlot: ActiveWeaponSlot = 1;
  private mags: Record<WeaponId, number> = this.buildFullMagMap();
  private reserveAmmo = 120;
  private medkits = 0;
  private firstAids = 0;
  private bandages = 0;
  private coolDrinks = 0;
  private painkillers = 0;
  private boost = 0;
  private boostHealAccum = 0;
  private lastLocalHealMs = 0;
  private vestLevel = 0;
  private helmetLevel = 0;
  private helmetHp = 0;
  private bagLevel = 0;
  private hasScope4x = false;
  private hasComp = false;
  private hasExtMag = false;
  private attachments: EquippedAttachments = { ...DEFAULT_EQUIPPED_ATTACHMENTS };
  private availableAttachments = new Set<AttachmentId>(['red_dot']);
  private equippedVehicleSkins: Record<string, string> = { coupe_rb: 'veh_silver_spyder' };
  private jerryCans = 0;
  private repairKits = 0;
  private fragCount = 0;
  private smokeCount = 0;
  private molotovCount = 0;
  private activeEmote: EmoteId | null = null;
  private emoteRemainSec = 0;
  private emoteElapsedSec = 0;
  private vehicleHitCooldowns = new Map<string, number>();

  private buildFullMagMap(): Record<WeaponId, number> {
    const map = {} as Record<WeaponId, number>;
    for (const id of ALL_WEAPON_IDS) {
      map[id] = WEAPON_SPECS[id].magSize;
    }
    return map;
  }

  private buildDefaultVehicleState(
    id: string,
    kind: VehicleKind,
    x: number,
    y: number,
    z: number,
    yaw: number,
    skinId?: string
  ): VehicleState {
    const spec = VEHICLE_SPEC_MAP[kind] ?? VEHICLE_SPEC_MAP.uaz_closed;
    return {
      id,
      kind,
      x,
      y,
      z,
      yaw,
      driverId: null,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      fuel: spec.fuelCapacity,
      engineOn: true,
      headlightsOn: false,
      braking: false,
      tyres: Array.from({ length: Math.max(0, spec.tyreCount) }, () => true),
      passengers: Array.from({ length: Math.max(1, spec.seats) }, () => null),
      skinId: skinId ?? this.equippedVehicleSkins[kind] ?? DEFAULT_VEHICLE_SKIN,
    };
  }

  private syncScopeAndModsFromAttachments(): void {
    const optic = this.attachments.optic;
    const opticSpec = getAttachmentSpec(optic);
    if (opticSpec?.scopeMag) {
      this.activeScope = opticSpec.scopeMag;
    }
    this.hasScope4x =
      optic === 'scope_4x' ||
      optic === 'scope_6x' ||
      optic === 'scope_8x' ||
      optic === 'scope_15x';
    this.hasComp =
      this.attachments.muzzle === 'compensator' ||
      this.attachments.muzzle === 'flash_hider' ||
      this.attachments.muzzle === 'suppressor';
    this.hasExtMag =
      this.attachments.magazine === 'ext_mag' ||
      this.attachments.magazine === 'ext_quickdraw_mag';
  }

  private reloadTimerMs = 0;
  private fireCooldownMs = 0;
  private weaponFireModes = new Map<WeaponId, FireMode>();
  private triggerReleasedSinceShot = true;
  private burstShotsRemaining = 0;
  private scoped = false;
  private hitmarkerState: 'none' | 'body' | 'head' = 'none';
  private hitmarkerTimer = 0;
  private muzzleTimer = 0;
  private autoOpenedDoors = new Set<string>();
  private lastDoorToggleMs = 0;
  private pendingDoorLocks = new Map<string, { open: boolean; untilMs: number }>();
  private vaultState: {
    kind?: 'window' | 'wall';
    startX: number;
    startY: number;
    startZ: number;
    entryX: number;
    entryZ: number;
    midExitX: number;
    midExitZ: number;
    sillCrossY: number;
    endX: number;
    endY: number;
    endZ: number;
    isHighDrop: boolean;
    t: number;
    dur: number;
  } | null = null;
  private windowPushAccum = 0;

  // 100-Player 10-Min 4-Zone State + Air Drops + Red Zone + Spatial Radar
  private zoneStage: 1 | 2 | 3 | 4 = 1;
  private zoneX = 0;
  private zoneZ = 0;
  private zoneRadius = 265;
  private nextZoneX = 0;
  private nextZoneZ = 0;
  private nextZoneRadius = ZONE_SCHEDULE_10MIN[0].endRadius;
  private spawnedDropStages = new Set<number>();
  private redZone: RedZoneState = {
    active: false,
    x: 0,
    z: 0,
    radius: 46,
    countdownSec: 32,
    timerSec: 0,
  };
  private redZoneArtilleryAccum = 0;
  private actorFootstepTrack = new Map<string, { x: number; z: number; nextStepSec: number }>();
  private gunfirePings: Array<{ id: string; x: number; z: number; expiresAt: number }> = [];
  private nearbyFootprints: FootprintRadarItem[] = [];
  private lastKillEvent: KillEffectEvent | null = null;
  private damageFlashSec = 0;
  private damageIndicatorAngleRad = 0;
  private aliveCount = 100;
  private totalCount = 100;
  private offlineBots: LocalBotState[] = [];
  private remoteActors: RemoteActorState[] = [];
  private localEliminated = false;
  private spectating = false;
  private spectateTargetId: string | null = null;
  private syncWaitingForParty = false;
  private canBeRecalled = false;
  private recalledNotice: string | null = null;
  private recalledNoticeTimerSec = 0;
  private recallWindowOpen = true;
  private recallTowers: RecallTowerState[] = RECALL_TOWERS.map((t) => ({ ...t, ready: true, cooldownSec: 0 }));
  private deadRecallableTeammatesCount = 0;
  private recallTowerRigs = new Map<
    string,
    { group: THREE.Group; core: THREE.Mesh; ring: THREE.Mesh; beam: THREE.Mesh; mat: THREE.MeshStandardMaterial; beamMat: THREE.MeshBasicMaterial }
  >();

  // Input State
  private heldKeys = new Set<string>();
  private mouseDownLeft = false;
  private pointerLocked = false;
  private dragLookActive = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileMoveX = 0;
  private mobileMoveZ = 0;
  private mobileFiring = false;
  private revivingHeld = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...DEFAULT_GAME_SETTINGS, ...settings };
    this.callbacks = callbacks;

    try {
      this.initScene();
      this.bindInputs();
      this.startLoop();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL 3D context failed to initialize.';
      this.disposed = true;
      this.callbacks.onRenderError?.(msg);
    }
  }

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const isWebDriver = typeof navigator !== 'undefined' && Boolean(navigator.webdriver);
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''));
    const preferLite = this.settings.quality === 'lite' || isWebDriver;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !preferLite && !this.isMobileDevice,
      powerPreference: isWebDriver ? 'default' : 'high-performance',
      preserveDrawingBuffer: isWebDriver,
    });
    this.isSoftwareGl = isSoftwareRendererContext(this.renderer.getContext());
    const isLite = preferLite || this.isSoftwareGl;
    const isCompactGpu = isLite || this.isMobileDevice;
    this.renderer.debug.onShaderError = (gl, program, vertexShader, fragmentShader) => {
      if (gl.isContextLost()) {
        this.contextLost = true;
        return;
      }
      const programLog = (gl.getProgramInfoLog(program) || '').trim();
      const vertexLog = (gl.getShaderInfoLog(vertexShader) || '').trim();
      const fragmentLog = (gl.getShaderInfoLog(fragmentShader) || '').trim();
      console.error(
        'WebGLProgram shader link error',
        { programLog, vertexLog, fragmentLog }
      );
    };

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setSize(width, height);
    this.applyQualitySettings();

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initialMist = 0xc4ddf0;
    const mistColor = new THREE.Color(initialMist);
    this.fogColorCur.copy(mistColor);
    this.fogDensityCur = isCompactGpu ? 0.00105 : 0.00082;
    this.scene.background = mistColor;
    this.scene.fog = new THREE.FogExp2(initialMist, this.fogDensityCur);

    const camFar = isCompactGpu ? 580 : 920;
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.25, camFar);

    // Atmospheric Sky Dome (Day/Night IST cycle, Stars, Moon, Golden Hour & Dynamic Weather Clouds)
    const skyGeo = new THREE.SphereGeometry(
      520,
      isCompactGpu ? 20 : 32,
      isCompactGpu ? 12 : 20
    );
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(120, 155, 95).normalize() },
        uNightMix: { value: this.nightMixCur },
        uCloudCoverage: { value: 0.28 },
        uOvercast: { value: 0.0 },
        uTwilight: { value: 0.0 },
        uLightning: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uNightMix;
        uniform float uCloudCoverage;
        uniform float uOvercast;
        uniform float uTwilight;
        uniform float uLightning;
        varying vec3 vWorldDir;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        vec2 hash2(vec2 p) {
          return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = rot * p * 2.04 + vec2(11.3, 7.1);
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);

          // Crisp azure-cerulean Rayleigh gradient + bright alpine horizon (BGMI daylight feel)
          vec3 dayZenith = mix(vec3(0.07, 0.30, 0.68), vec3(0.24, 0.32, 0.42), uOvercast);
          vec3 dayMid = mix(vec3(0.28, 0.60, 0.89), vec3(0.42, 0.50, 0.58), uOvercast);
          vec3 dayHorizon = mix(vec3(0.76, 0.87, 0.95), vec3(0.52, 0.58, 0.64), uOvercast);
          dayHorizon = mix(dayHorizon, vec3(0.93, 0.59, 0.36), uTwilight * (1.0 - uOvercast * 0.72));
          dayMid = mix(dayMid, vec3(0.58, 0.44, 0.54), uTwilight * 0.48 * (1.0 - uOvercast * 0.7));

          vec3 nightZenith = mix(vec3(0.012, 0.025, 0.068), vec3(0.026, 0.04, 0.062), uOvercast);
          vec3 nightMid = mix(vec3(0.032, 0.068, 0.145), vec3(0.046, 0.064, 0.098), uOvercast);
          vec3 nightHorizon = mix(vec3(0.072, 0.125, 0.225), vec3(0.075, 0.098, 0.135), uOvercast);

          vec3 zenith = mix(dayZenith, nightZenith, uNightMix);
          vec3 midSky = mix(dayMid, nightMid, uNightMix);
          vec3 horizon = mix(dayHorizon, nightHorizon, uNightMix);

          vec3 col = mix(horizon, midSky, pow(max(smoothstep(0.0, 0.32, h), 0.0001), 0.78));
          col = mix(col, zenith, smoothstep(0.24, 0.92, h));

          // Mie forward atmospheric scattering + crisp solar corona
          float sunDot = max(dot(d, uSunDir), 0.0001);
          float daySunScale = (1.0 - uNightMix) * (1.0 - uOvercast * 0.84);
          col += vec3(1.0, 0.84, 0.60) * pow(sunDot, 5.0) * 0.18 * daySunScale;
          col += vec3(1.0, 0.90, 0.72) * pow(sunDot, 28.0) * 0.28 * daySunScale;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9975, 0.9996, sunDot) * 1.15 * daySunScale;

          // Sub-pixel pinpoint twinkling starfield & crisp moon at Night (7 PM - 6:59 AM IST)
          if (uNightMix > 0.05 && d.y > 0.01) {
            float clearNight = uNightMix * (1.0 - uOvercast * 0.88);
            vec2 starUv = (d.xz / (d.y + 0.42)) * 96.0;
            vec2 sCell = floor(starUv);
            vec2 sLocal = fract(starUv) - 0.5;
            vec2 sJitter = (hash2(sCell) - 0.5) * 0.65;
            float sSeed = hash(sCell + vec2(3.7, 9.2));
            if (sSeed > 0.955) {
              float distToStar = length(sLocal - sJitter);
              float starPoint = smoothstep(0.09, 0.015, distToStar);
              float twinkle = 0.68 + 0.32 * sin(uTime * 2.3 + sSeed * 120.0);
              vec3 starTint = mix(vec3(0.84, 0.90, 1.0), vec3(1.0, 0.94, 0.84), fract(sSeed * 37.0));
              col += starTint * starPoint * smoothstep(0.02, 0.25, d.y) * twinkle * clearNight * 0.92;
            }
            float moonHalo = pow(sunDot, 22.0) * 0.16 * clearNight;
            float moonDisc = smoothstep(0.9986, 0.9993, dot(d, uSunDir)) * clearNight;
            col += vec3(0.58, 0.74, 0.96) * moonHalo + vec3(0.94, 0.97, 1.0) * moonDisc * 1.15;
          }

          // Multi-layered shadowed alpine clouds with silver-lining rim scattering
          if (d.y > 0.015) {
            vec2 projUv = d.xz / (d.y + 0.18);
            vec2 windUv = projUv * 0.92 + vec2(uTime * 0.0075, uTime * 0.0028);
            float baseFbm = fbm(windUv * 1.8);
            float detailFbm = noise(windUv * 4.4 + vec2(baseFbm * 0.8, -uTime * 0.003));
            float cloudShape = baseFbm * 0.72 + detailFbm * 0.28;
            float thresh = mix(0.60, 0.30, clamp(uCloudCoverage, 0.0, 1.0));
            float cloudMask = smoothstep(thresh, thresh + 0.18, cloudShape) * smoothstep(0.015, 0.17, d.y);

            // Directional lighting estimate along sun direction for realistic self-shadowed cloud bellies
            float sunOffset = fbm((windUv + uSunDir.xz * 0.045) * 1.8);
            float litEdge = clamp((cloudShape - sunOffset) * 3.8 + 0.55, 0.0, 1.0);
            vec3 dayCloudDark = mix(vec3(0.66, 0.74, 0.84), vec3(0.34, 0.39, 0.46), uOvercast);
            vec3 dayCloudLit = mix(vec3(0.99, 0.99, 1.0), vec3(0.58, 0.63, 0.70), uOvercast);
            vec3 dayCloud = mix(dayCloudDark, dayCloudLit, litEdge);
            dayCloud += vec3(0.24, 0.15, 0.07) * (pow(sunDot, 4.0) * 0.65 + uTwilight * 0.38) * (1.0 - uOvercast * 0.7);
            vec3 nightCloud = mix(vec3(0.08, 0.12, 0.21), vec3(0.06, 0.08, 0.12), uOvercast);
            vec3 cloudCol = mix(dayCloud, nightCloud, uNightMix);
            float cloudAlpha = mix(0.62, 0.88, uOvercast);
            col = mix(col, cloudCol, cloudMask * cloudAlpha);
          }

          col += vec3(0.76, 0.86, 1.0) * uLightning * 0.65;
          if (d.y < 0.0) {
            vec3 groundFade = mix(vec3(0.45, 0.5, 0.54), vec3(0.04, 0.07, 0.13), uNightMix);
            col = mix(horizon, groundFade, clamp(-d.y * 4.0, 0.0, 1.0));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyDomeMesh.frustumCulled = false;
    this.skyDomeMesh.renderOrder = -2;
    this.skyDomeMesh.scale.setScalar((camFar * 0.94) / 520);
    this.scene.add(this.skyDomeMesh);

    // Bake physically balanced studio/sky PMREM IBL for crisp clearcoat & gold reflections without white blowout
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const studioEnv = createBalancedStudioEnvScene();
      this.envRenderTarget = pmrem.fromScene(studioEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      studioEnv.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
      pmrem.dispose();
    } catch {
      // ignore if WebGL context cannot allocate PMREM
    }

    this.hemiLight = new THREE.HemisphereLight(0xb2d4f4, 0x3f3829, 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d6, 1.55);
    this.sunLight.position.set(120, 175, 95);
    this.sunLight.castShadow = !isLite && this.settings.shadowsEnabled;
    const shadowSize = isCompactGpu ? 1024 : 1536;
    this.currentShadowSize = shadowSize;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    const d = this.isMobileDevice ? 52 : 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.syncSunShadowBias();
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    if (!isCompactGpu) {
      this.muzzlePointLight = new THREE.PointLight(0xffb44c, 0, 16, 2);
      this.scene.add(this.muzzlePointLight);
    }

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
      isCompactGpu
    );
    this.buildTerrain(isLite);
    this.decorations = buildHimachalLandmarks(
      this.scene,
      this.textures,
      !isLite && this.settings.shadowsEnabled,
      isLite
    );
    this.colliders = this.decorations.colliders;
    this.floorPads = this.decorations.floorPads;
    this.fuelStations = this.decorations.fuelStations;
    this.doors = this.decorations.doors;
    this.doors.forEach((door) => this.doorMap.set(door.id, door));

    this.initSnowSystem(isLite);
    this.initRainSystem(isLite);
    this.initSkyWindSystem(isLite);
    this.updateWeatherAtmosphere(10);
    this.initWildlife();

    const planeRig = createCargoPlaneGroup(!isLite, this.textures);
    this.cargoPlaneGroup = planeRig.group;
    this.cargoPropellers = planeRig.propellers;
    this.setCargoPlaneSkin = planeRig.setPlaneSkin;
    this.setCargoPlaneRampOpen = planeRig.setRampOpen;
    this.updateCargoPlaneKinematics = planeRig.updateKinematics;
    this.setCargoPlaneSkin(this.localEquippedSkins.plane);
    this.cargoPlaneGroup.visible = false;
    this.scene.add(this.cargoPlaneGroup);

    this.buildBoardingStairLiftGroup();
    this.buildRecallTowers();

    const zoneGeo = new THREE.CylinderGeometry(1, 1, 140, 48, 1, true);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    this.zoneMesh.visible = false;
    this.scene.add(this.zoneMesh);

    const nextZoneGeo = new THREE.CylinderGeometry(1, 1, 20, 48, 1, true);
    const nextZoneMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.nextZoneMesh = new THREE.Mesh(nextZoneGeo, nextZoneMat);
    this.nextZoneMesh.visible = false;
    this.scene.add(this.nextZoneMesh);

    const redZoneGeo = new THREE.CylinderGeometry(1, 1, 95, 36, 1, true);
    const redZoneMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.redZoneMesh = new THREE.Mesh(redZoneGeo, redZoneMat);
    this.redZoneMesh.visible = false;
    this.scene.add(this.redZoneMesh);

    this.localRig = createOperatorRig(this.localSkin, this.localCreature, this.textures, !isLite);
    this.localRig.root.visible = false;
    this.scene.add(this.localRig.root);

    this.glbController = new GlbCharacterController(
      !isLite && this.settings.shadowsEnabled,
      (state) => {
        this.localRig?.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
        this.callbacks.onGlbAvatarChange?.(state);
      },
      this.textures
    );
    this.localRig.root.add(this.glbController.root);
    this.syncGlbLoadout();
    void preloadAllGlbTemplates(
      getCreatureGlbArchetype(this.localCreature),
      this.localPet !== 'none' ? getPetGlbArchetype(this.localPet) : undefined
    );
    this.unsubGlbReady = onGlbTemplatesReady(() => {
      if (this.disposed) return;
      this.syncGlbLoadout();
      this.rebuildPetRigs();
      this.refreshLobbySquadRigs();
      this.localRig?.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
    });

    // 3D Lobby Showcase Machined Titanium Tactical Turntable Pad
    const pedGroup = new THREE.Group();
    const pedX = 168;
    const pedZ = -137.5;
    const pedY = this.walkSurfaceHeightAt(pedX, pedZ);
    pedGroup.position.set(pedX, pedY + 0.08, pedZ);
    const roadPad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.92, 4.24, 0.16, 48),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.56, metalness: 0.42 })
    );
    roadPad.position.y = 0.0;
    roadPad.receiveShadow = true;
    const roadInner = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.55, 0.045, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        map: this.textures.gunMetalTex,
        roughness: 0.42,
        metalness: 0.52,
      })
    );
    roadInner.position.y = 0.072;
    roadInner.receiveShadow = true;
    const innerHubPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.56, 1.62, 0.022, 36),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.68 })
    );
    innerHubPad.position.y = 0.095;
    innerHubPad.receiveShadow = true;
    const cleatMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });
    const cleatGeo = new THREE.BoxGeometry(0.16, 0.036, 0.24);
    for (let c = 0; c < 12; c++) {
      const ang = (c / 12) * Math.PI * 2;
      const cleat = new THREE.Mesh(cleatGeo, cleatMat);
      cleat.position.set(Math.cos(ang) * 3.68, 0.088, Math.sin(ang) * 3.68);
      cleat.rotation.y = -ang;
      pedGroup.add(cleat);
    }
    const goldEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.24,
      metalness: 0.86,
      emissive: 0xd97706,
      emissiveIntensity: 0.38,
      side: THREE.DoubleSide,
    });
    const goldEdge = new THREE.Mesh(
      new THREE.RingGeometry(3.46, 3.56, 48),
      goldEdgeMat
    );
    goldEdge.rotation.x = -Math.PI / 2;
    goldEdge.position.y = 0.096;
    const innerEdge = new THREE.Mesh(new THREE.RingGeometry(1.56, 1.62, 36), goldEdgeMat);
    innerEdge.rotation.x = -Math.PI / 2;
    innerEdge.position.y = 0.107;

    // Clean Titanium Pedestal Trim Accent (no glowing fire particles at feet)
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.56, 48), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.106;
    auraRing.visible = false;

    const orbGeo = new THREE.BufferGeometry();
    orbGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -10, 0]), 3));
    const orbMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.06,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const auraOrbs = new THREE.Points(orbGeo, orbMat);
    auraOrbs.visible = false;

    this.lobbyAuraRing = auraRing;
    this.lobbyAuraMat = auraMat;
    this.lobbyAuraOrbs = auraOrbs;
    this.lobbyAuraOrbsMat = orbMat;

    const sunsetRimLight = new THREE.PointLight(0xfbbf24, 1.15, 11, 1.5);
    sunsetRimLight.position.set(1.6, 2.3, 2.4);
    const frontKeyLight = new THREE.PointLight(0xfff6ea, 10.5, 14, 1.2);
    frontKeyLight.position.set(-1.55, 2.38, -2.95);
    const sideFillLight = new THREE.PointLight(0xdbeafe, 6.2, 14, 1.2);
    sideFillLight.position.set(2.05, 1.92, -2.45);
    pedGroup.add(roadPad, roadInner, innerHubPad, goldEdge, innerEdge, auraRing, auraOrbs, sunsetRimLight, frontKeyLight, sideFillLight);

    // Scenic Himachal Mountain Base Camp around showcase overlook (angled flanks & backdrop, clear of camera)
    const campTentMat = new THREE.MeshStandardMaterial({ color: 0x3f4e32, roughness: 0.9, metalness: 0.04 });
    const campWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.86, metalness: 0.04 });
    const campCrateMat = new THREE.MeshStandardMaterial({ color: 0x4b5320, roughness: 0.68, metalness: 0.18 });
    const campStoneMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      map: this.textures.graniteRock,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.9,
      metalness: 0.06,
    });
    const campStoneWs = 10;
    const campStoneHs = 8;
    const campStoneGeo = new THREE.SphereGeometry(0.19, campStoneWs, campStoneHs);
    const campStonePos = campStoneGeo.attributes.position;
    for (let si = 0; si < campStonePos.count; si++) {
      const sx = campStonePos.getX(si);
      const sy = campStonePos.getY(si);
      const sz = campStonePos.getZ(si);
      const crag = 1 + Math.sin(sx * 16 + sz * 12) * 0.12 + Math.cos(sy * 14 - sx * 10) * 0.06;
      campStonePos.setXYZ(si, sx * crag, (sy < -0.05 ? -0.05 + (sy + 0.05) * 0.25 : sy) * crag, sz * crag);
    }
    campStonePos.needsUpdate = true;
    campStoneGeo.computeVertexNormals();
    const csNorm = campStoneGeo.attributes.normal;
    for (let iy = 1; iy < campStoneHs; iy++) {
      const a = iy * (campStoneWs + 1);
      const b = a + campStoneWs;
      let nx = csNorm.getX(a) + csNorm.getX(b);
      let ny = csNorm.getY(a) + csNorm.getY(b);
      let nz = csNorm.getZ(a) + csNorm.getZ(b);
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      csNorm.setXYZ(a, nx, ny, nz);
      csNorm.setXYZ(b, nx, ny, nz);
    }
    csNorm.needsUpdate = true;

    // 1. Tactical Olive Mountain Ridge Tent (set back clear of right-side Missions UI)
    const tentGroup = new THREE.Group();
    tentGroup.position.set(-6.8, -0.05, 5.8);
    tentGroup.rotation.y = 0.56;
    const tentBody = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.8, 3), campTentMat);
    tentBody.rotation.z = Math.PI / 2;
    tentBody.rotation.y = Math.PI / 2;
    tentBody.scale.set(1.05, 1.0, 0.92);
    tentBody.position.y = 0.72;
    tentBody.castShadow = !isLite;
    tentBody.receiveShadow = true;
    const tentPoleF = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.95, 6), campWoodMat);
    tentPoleF.position.set(0, 0.95, 1.42);
    const tentPoleB = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.95, 6), campWoodMat);
    tentPoleB.position.set(0, 0.95, -1.42);
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.3 })
    );
    lantern.position.set(0.25, 1.28, 1.32);
    tentGroup.add(tentBody, tentPoleF, tentPoleB, lantern);

    // 2. Stone-ringed Himalayan Campfire Pit (positioned clear of squadmates on right flank)
    const fireGroup = new THREE.Group();
    fireGroup.position.set(5.4, -0.04, 3.1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const stone = new THREE.Mesh(campStoneGeo, campStoneMat);
      stone.position.set(Math.cos(a) * 0.52, 0.07, Math.sin(a) * 0.52);
      stone.rotation.set((i % 3) * 0.25, a + 0.6, (i % 2) * 0.2);
      stone.scale.set(1.18, 0.68, 0.95 + (i % 3) * 0.12);
      fireGroup.add(stone);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.85, 6), campWoodMat);
      log.position.set(0, 0.14, 0);
      log.rotation.z = Math.PI / 2 - 0.25;
      log.rotation.y = (i / 3) * Math.PI;
      fireGroup.add(log);
    }
    const emberCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.44, 7),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    emberCore.position.y = 0.24;
    const fireLight = new THREE.PointLight(0xf97316, 1.5, 9, 1.8);
    fireLight.position.set(0, 0.55, 0);
    fireGroup.add(emberCore, fireLight);
    this.lobbyCampFireLight = fireLight;

    // 3. Stacked Military Ammo Crates + Jerrycan + Timber Bench + Brigade Flag Mast
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.54, 0.62), campCrateMat);
    crateA.position.set(3.85, 0.22, 0.55);
    crateA.rotation.y = -0.35;
    crateA.castShadow = !isLite;
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.48), campCrateMat);
    crateB.position.set(3.85, 0.7, 0.55);
    crateB.rotation.y = -0.18;
    const jerryCan = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.44, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.46, metalness: 0.32 })
    );
    jerryCan.position.set(4.42, 0.18, 0.85);
    jerryCan.rotation.y = 0.4;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 0.42), campWoodMat);
    bench.position.set(-3.75, 0.36, 0.68);
    bench.rotation.y = 0.68;
    const benchLegL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.38), campWoodMat);
    benchLegL.position.set(-4.15, 0.16, 0.34);
    const benchLegR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.38), campWoodMat);
    benchLegR.position.set(-3.35, 0.16, 1.02);

    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 2.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 })
    );
    flagPole.position.set(7.4, 1.35, 6.2);
    const flagPennant = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65, side: THREE.DoubleSide })
    );
    flagPennant.position.set(6.92, 2.38, 6.2);
    pedGroup.add(tentGroup, fireGroup, crateA, crateB, jerryCan, bench, benchLegL, benchLegR, flagPole, flagPennant);

    this.lobbyLegacyProps = pedGroup.children.filter((c) => c !== auraRing && c !== auraOrbs);
    const lobbyEnv = createLobbyEnvironment(isCompactGpu);
    lobbyEnv.group.position.set(0, 0.095, 0);
    lobbyEnv.setTheme(this.lobbyTheme);
    lobbyEnv.setStageMode(this.lobbyStageMode);
    pedGroup.add(lobbyEnv.group);
    this.lobbyEnv = lobbyEnv;

    const inspectGroup = new THREE.Group();
    inspectGroup.position.set(0, 0.095, 0);
    inspectGroup.visible = false;
    pedGroup.add(inspectGroup);
    this.lobbyInspectGroup = inspectGroup;

    pedGroup.visible = false;
    this.scene.add(pedGroup);
    this.lobbyShowcaseGroup = pedGroup;
    this.lobbyRimLight = sunsetRimLight;
    this.lobbyGoldEdgeMat = goldEdgeMat;
    this.rebuildLobbyParkedVehicle();
    this.rebuildPetRigs();
    this.syncLobbySceneState();

    const initialPoolCount = isLite ? 6 : 10;
    for (let i = 0; i < initialPoolCount; i++) {
      const rig = createOperatorRig('default', 'commando', this.textures, false);
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.rigPool.push({
        rig,
        assignedActorId: null,
        curX: 0,
        curY: 0,
        curZ: 0,
        curYaw: 0,
      });
    }

    this.muzzleFlash = new THREE.Group();
    const muzzleSpriteMat = new THREE.SpriteMaterial({
      map: this.textures.vfxGlow,
      color: 0xffe49e,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.muzzleFlashSprite = new THREE.Sprite(muzzleSpriteMat);
    this.muzzleFlashSprite.scale.set(0.55, 0.55, 1);
    const bladeGeo = new THREE.PlaneGeometry(0.46, 0.22);
    const bladeMat = new THREE.MeshBasicMaterial({
      map: this.textures.vfxGlow,
      color: 0xffb347,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bladeA = new THREE.Mesh(bladeGeo, bladeMat);
    const bladeB = new THREE.Mesh(bladeGeo, bladeMat);
    bladeB.rotation.z = Math.PI * 0.5;
    this.muzzleFlash.add(this.muzzleFlashSprite, bladeA, bladeB);
    this.muzzleFlash.visible = false;
    this.scene.add(this.muzzleFlash);

    const tracerGeo = new THREE.CylinderGeometry(0.018, 0.008, 1, 6);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xfff3a8,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(tracerGeo, tracerMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({ mesh, life: 0, maxLife: 0.09, active: false });
    }

    for (let i = 0; i < 28; i++) {
      const spMat = new THREE.SpriteMaterial({
        map: this.textures.vfxGlow,
        color: 0xffb74d,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spMat);
      sprite.scale.set(0.24, 0.24, 1);
      sprite.visible = false;
      this.scene.add(sprite);
      this.sparks.push({ sprite, vel: new THREE.Vector3(), life: 0, maxLife: 0.35, active: false });
    }

    const bloodGeo = new THREE.SphereGeometry(0.06, 6, 5);
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(bloodGeo, bloodMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bloodSparks.push({ mesh, vel: new THREE.Vector3(), life: 0, active: false });
    }

    const casingGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.044, 6);
    const casingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.92 });
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(casingGeo, casingMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shellCasings.push({ mesh, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, floorY: 0, life: 0, active: false });
    }

    if (!this.isSoftwareGl) {
      this.applyQualitySettings();
      if (this.isMobileDevice) {
        // Defer full shader pre-compile on mobile so the first lobby frame paints immediately
        window.setTimeout(() => {
          if (!this.disposed && !this.contextLost && !this.renderer.getContext().isContextLost()) {
            try {
              this.renderer.compile(this.scene, this.camera);
            } catch {
              // ignore deferred compile hiccup
            }
          }
        }, 160);
      } else {
        this.renderer.compile(this.scene, this.camera);
      }
    }
  }

  private initPostProcessing(width: number, height: number): void {
    if (this.isSoftwareGl || this.composer) return;
    const composer = new EffectComposer(this.renderer);
    const dpr = this.renderer.getPixelRatio();
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(this.scene, this.camera));

    // Half-resolution bloom with high threshold (1.12) keeps boots/snow glow-free and cuts GPU fill-rate 4x
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width >> 1), Math.max(1, height >> 1)),
      0.14,
      0.32,
      1.12
    );
    composer.addPass(bloomPass);

    const gradePass = new ShaderPass(BGMI_GRADE_SHADER);
    gradePass.uniforms.uResolution.value.set(width * dpr, height * dpr);
    composer.addPass(gradePass);

    composer.addPass(new OutputPass());

    const fxaaPass = new ShaderPass(FXAAShader);
    fxaaPass.uniforms['resolution'].value.set(1 / Math.max(1, width * dpr), 1 / Math.max(1, height * dpr));
    composer.addPass(fxaaPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
    this.gradePass = gradePass;
    this.fxaaPass = fxaaPass;
    this.composerEnabled = true;
  }

  private initSnowSystem(isLite: boolean): void {
    const count = isLite ? 360 : 720;
    this.snowPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.snowPositions[i * 3 + 1] = Math.random() * 45;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const snowCanvas = document.createElement('canvas');
    snowCanvas.width = 64;
    snowCanvas.height = 64;
    const sctx = snowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.45, 'rgba(236,246,255,0.65)');
      grad.addColorStop(1, 'rgba(220,238,255,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 64, 64);
    }
    const snowTex = new THREE.CanvasTexture(snowCanvas);
    snowTex.needsUpdate = true;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: snowTex,
      size: 0.28,
      transparent: true,
      opacity: 0.72,
      alphaTest: 0.04,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(geo, mat);
    this.scene.add(this.snowPoints);
  }

  private initRainSystem(isLite: boolean): void {
    const count = isLite ? 380 : 820;
    this.rainPositions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 66;
      const ry = Math.random() * 32;
      const rz = (Math.random() - 0.5) * 66;
      const b = i * 6;
      this.rainPositions[b] = rx;
      this.rainPositions[b + 1] = ry;
      this.rainPositions[b + 2] = rz;
      this.rainPositions[b + 3] = rx - 0.09;
      this.rainPositions[b + 4] = ry - 1.05;
      this.rainPositions[b + 5] = rz - 0.05;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xc8dff5,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private initSkyWindSystem(isLite: boolean): void {
    const count = isLite ? 32 : 56;
    this.skyWindPositions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const sx = (Math.random() - 0.5) * 22;
      const sy = (Math.random() - 0.5) * 18;
      const sz = (Math.random() - 0.5) * 22;
      const b = i * 6;
      this.skyWindPositions[b] = sx;
      this.skyWindPositions[b + 1] = sy;
      this.skyWindPositions[b + 2] = sz;
      this.skyWindPositions[b + 3] = sx;
      this.skyWindPositions[b + 4] = sy - 3.6;
      this.skyWindPositions[b + 5] = sz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.skyWindPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.skyWindLines = new THREE.LineSegments(geo, mat);
    this.skyWindLines.visible = false;
    this.skyWindLines.frustumCulled = false;
    this.scene.add(this.skyWindLines);
  }

  public setWeather(next: LiveWeatherState): void {
    this.liveWeather = refreshWeatherClock({ ...next, isNight: false });
  }

  public getWeather(): LiveWeatherState {
    return this.liveWeather;
  }

  private updateWeatherAtmosphere(dt: number): void {
    this.weatherClockAccum += dt;
    if (this.weatherClockAccum >= 5) {
      this.weatherClockAccum = 0;
      this.liveWeather = refreshWeatherClock(this.liveWeather);
    }

    // Strictly locked crisp sunny mountain daylight across lobby and match (no night, no gloomy storms, no lightning flashes)
    this.nightMixCur = 0.0;
    this.overcastCur = 0.0;
    this.lightningFlash = 0.0;

    // Steady high late-morning sun angle for sharp human silhouettes & clear enemy visibility
    const elev = 0.96;
    const az = 0.52;
    this.skyDirVec
      .set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev))
      .normalize();

    const isLite = this.settings.quality === 'lite' || this.isSoftwareGl;
    _dayFog.setHex(0xc4ddf0);
    this.fogColorCur.copy(_dayFog);

    const targetDensity = isLite ? 0.00102 : 0.00076;
    this.fogDensityCur = THREE.MathUtils.damp(this.fogDensityCur, targetDensity, 4.0, dt);

    const opaqueLobby =
      this.mode === 'title' &&
      this.lobbyStage === 'lobby' &&
      Boolean(this.lobbyEnv?.usesOpaqueBackdrop());

    if (opaqueLobby) {
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = 0.00002;
      }
      this.sunLight.color.setHex(0xfff6e8);
      this.sunLight.intensity = 0.58;
      this.hemiLight.color.setHex(0xe8f3ff);
      this.hemiLight.groundColor.setHex(0x6b5c49);
      this.hemiLight.intensity = 0.78;
      this.scene.environmentIntensity = 1.0;
      const plateTex = this.lobbyEnv?.getBackdropTexture() ?? null;
      if (plateTex) {
        if (this.scene.background !== plateTex) {
          this.scene.background = plateTex;
        }
        this.scene.backgroundIntensity = 1.06;
      } else if (!(this.scene.background instanceof THREE.Color)) {
        this.scene.background = this.fogColorCur.clone();
      }
      if (this.skyDomeMesh) this.skyDomeMesh.visible = false;
      if (this.distantMountainMesh) this.distantMountainMesh.visible = false;
      if (this.terrainMesh) this.terrainMesh.visible = false;
      if (plateTex && this.lobbyAuraRing) this.lobbyAuraRing.visible = false;
      if (!this.wasOpaqueLobby || this.scene.children.length !== this.lastOpaqueSceneChildCount) {
        this.syncOpaqueLobbyWorldVisibility(true);
      }
      return;
    }

    if (this.wasOpaqueLobby || this.hiddenForOpaqueLobby.size > 0) {
      this.syncOpaqueLobbyWorldVisibility(false);
    }
    if (this.skyDomeMesh) this.skyDomeMesh.visible = true;
    if (this.distantMountainMesh) this.distantMountainMesh.visible = true;
    if (this.terrainMesh) this.terrainMesh.visible = true;
    this.scene.environmentIntensity = 1.0;
    this.scene.backgroundIntensity = 1.0;

    if (!(this.scene.background instanceof THREE.Color)) {
      this.scene.background = this.fogColorCur.clone();
    } else {
      this.scene.background.copy(this.fogColorCur);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.fogColorCur);
      this.scene.fog.density = this.fogDensityCur;
    }

    _daySunCol.setHex(0xfff6e4);
    this.sunLight.color.copy(_daySunCol);
    this.sunLight.intensity = 2.48;

    _dayHemiSky.setHex(0xd4eeff);
    this.hemiLight.color.copy(_dayHemiSky);
    _dayHemiGround.setHex(0x837b5f);
    this.hemiLight.groundColor.copy(_dayHemiGround);
    this.hemiLight.intensity = 1.22;

    if (this.skyDomeMesh) {
      const u = (this.skyDomeMesh.material as THREE.ShaderMaterial).uniforms;
      u.uSunDir.value.copy(this.skyDirVec);
      u.uNightMix.value = 0.0;
      u.uOvercast.value = 0.0;
      u.uCloudCoverage.value = 0.18;
      u.uTwilight.value = 0.0;
      u.uLightning.value = 0.0;
      if (this.distantMountainUniforms) {
        this.distantMountainUniforms.uSunDir.value.copy(this.skyDirVec);
        this.distantMountainUniforms.uFogColor.value.copy(this.fogColorCur);
        this.distantMountainUniforms.uNightMix.value = 0.0;
        this.distantMountainUniforms.uOvercast.value = 0.0;
        this.distantMountainUniforms.uTwilight.value = 0.0;
      }
    }
  }

  private initWildlife(): void {
    const placements: Array<{ kind: AnimalRig['kind']; x: number; z: number }> = [
      { kind: 'snow_leopard', x: -145, z: -145 },
      { kind: 'snow_leopard', x: 142, z: -135 },
      { kind: 'yak', x: -188, z: -132 },
      { kind: 'yak', x: 192, z: -175 },
      { kind: 'yak', x: 135, z: -172 },
      { kind: 'deer', x: -145, z: 58 },
      { kind: 'deer', x: 24, z: 18 },
      { kind: 'deer', x: -25, z: -32 },
      { kind: 'deer', x: 145, z: 72 },
      { kind: 'deer', x: -24, z: 162 },
      { kind: 'eagle', x: 168, z: -152 },
      { kind: 'eagle', x: -172, z: -168 },
      { kind: 'eagle', x: 0, z: -12 },
    ];
    placements.forEach((p, i) => {
      const rig = createAnimalRig(p.kind, p.x, p.z, i * 1.1);
      const y = p.kind === 'eagle' ? groundHeightAt(p.x, p.z) + 34 : surfaceHeightAt(p.x, p.z);
      rig.root.position.set(p.x, y, p.z);
      this.scene.add(rig.root);
      this.animals.push(rig);
    });
  }

  private buildTerrain(isLite: boolean): void {
    const segs = isLite ? 112 : this.isMobileDevice ? 144 : 176;
    const size = this.terrainSize;
    this.terrainSegs = segs;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    this.terrainHeights = new Float32Array(pos.count);
    const colors = new Float32Array(pos.count * 3);
    // Rich sunlit BGMI Erangel/Livik-inspired alpine biome palette (true linear RGB for 2.15 sun + ACESFilmic)
    const cBank = new THREE.Color(0.26, 0.205, 0.125);
    const cSouthMeadow = new THREE.Color(0.145, 0.2, 0.048);
    const cCentralGrass = new THREE.Color(0.082, 0.155, 0.036);
    const cNorthPine = new THREE.Color(0.042, 0.088, 0.028);
    const cAlpineRock = new THREE.Color(0.16, 0.168, 0.174);
    const cSnow = new THREE.Color(0.74, 0.81, 0.89);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);
      this.terrainHeights[i] = y;

      // Smooth biome transitions with zero hard triangle-band color edges
      const southT = THREE.MathUtils.smoothstep(z, 90, 175) * (1 - THREE.MathUtils.smoothstep(y, 3.5, 9.5));
      const northT = THREE.MathUtils.smoothstep(-z, 45, 145);
      col.copy(cCentralGrass).lerp(cSouthMeadow, southT).lerp(cNorthPine, northT);

      const bankT = 1 - THREE.MathUtils.smoothstep(y, 0.2, 1.75);
      col.lerp(cBank, bankT);

      const rockStart = THREE.MathUtils.lerp(20.0, 14.5, northT);
      const rockT = THREE.MathUtils.smoothstep(y, rockStart, rockStart + 5.5);
      col.lerp(cAlpineRock, rockT);

      const snowStart = THREE.MathUtils.lerp(25.0, 16.5, northT);
      const snowT = THREE.MathUtils.smoothstep(y, snowStart, snowStart + 5.8);
      col.lerp(cSnow, snowT);

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.terrainDetail,
      normalMap: this.textures.terrainNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.95,
      metalness: 0.01,
    });
    mat.customProgramCacheKey = () => 'himachal_terrain_v4';
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `varying vec3 vTerPos;\nvarying vec3 vTerNorm;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTerPos = position;
        vTerNorm = normal;`
      );
      shader.fragmentShader = `varying vec3 vTerPos;\nvarying vec3 vTerNorm;
      float terHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float terNoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(terHash(i), terHash(i + vec2(1.0, 0.0)), f.x), mix(terHash(i + vec2(0.0, 1.0)), terHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      ${shader.fragmentShader}`.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 wp = vTerPos.xz;
        mat2 rotT = mat2(0.8, 0.6, -0.6, 0.8);
        float nBroad = terNoise(wp * 0.018);
        float nMid = terNoise(rotT * wp * 0.065 + vec2(nBroad * 1.4, -nBroad * 1.1));
        float nMicro = terNoise(rotT * wp * 0.34 + vec2(7.3, 2.9));
        float nBlade = terNoise(wp * 2.35 + vec2(nMicro * 1.6, -nMid * 1.2));
        float fbmVal = nBroad * 0.48 + nMid * 0.32 + nMicro * 0.20;
        vec3 warmSoil = vec3(0.68, 0.61, 0.48);
        vec3 lushPatch = vec3(1.16, 1.12, 0.92);
        diffuseColor.rgb *= mix(warmSoil, lushPatch, fbmVal) * (0.88 + 0.24 * nBlade);
        // Subtle sunlit moss/clover & warm dry-grass patches to erase flat sheets across wide fields
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.02, 0.72), smoothstep(0.54, 0.84, nBroad) * 0.46);
        // Wet darkened shoreline pebbles & silt near Beas river waterline
        float wetBank = 1.0 - smoothstep(-0.2, 1.05, vTerPos.y + (nMid - 0.5) * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.19, 0.17) * (0.86 + 0.28 * nMicro), wetBank * 0.72);
        // Smooth organic granite cliff faces on steep slopes (domain-warped, zero straight stripes)
        float nY = normalize(vTerNorm).y;
        float slopeRock = 1.0 - smoothstep(0.56, 0.86, nY + (nMid - 0.5) * 0.08);
        if (slopeRock > 0.02) {
          float cliffTex = terNoise(vec2(vTerPos.y * 0.72 + nBroad * 2.8, (wp.x * 0.16 - wp.y * 0.13) + nMid * 2.1));
          vec3 cliffCol = mix(vec3(0.28, 0.29, 0.31), vec3(0.49, 0.47, 0.44), cliffTex * 0.68 + nMicro * 0.32);
          diffuseColor.rgb = mix(diffuseColor.rgb, cliffCol, slopeRock * 0.88);
        }
        // Natural snow ledges accumulating on high peaks and flatter north-facing alpine shoulders
        float northPush = (1.0 - smoothstep(-145.0, 40.0, vTerPos.z)) * 6.8;
        float snowLine = smoothstep(22.5, 30.2, vTerPos.y + (fbmVal - 0.5) * 6.2 + northPush);
        float snowSlope = smoothstep(0.44, 0.80, nY);
        vec3 snowCol = mix(vec3(0.88, 0.92, 0.97), vec3(0.98, 0.99, 1.0), nMicro);
        diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, snowLine * snowSlope * 0.88);`
      );
    };
    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.castShadow = false;
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.updateMatrix();
    this.terrainMesh.matrixAutoUpdate = false;
    this.scene.add(this.terrainMesh);

    // 360-degree seamless 2-layer snow-capped Himalayan panorama (per-pixel ridged FBM, zero polygon lines)
    const mtnRadius = this.camera.far * 0.82;
    const mtnHeight = mtnRadius * 1.1;
    const mtnGeo = new THREE.CylinderGeometry(mtnRadius, mtnRadius, mtnHeight, isLite ? 72 : 120, 1, true);
    this.distantMountainUniforms = {
      uSunDir: { value: this.skyDirVec.clone() },
      uFogColor: { value: this.fogColorCur.clone() },
      uNightMix: { value: this.nightMixCur },
      uOvercast: { value: this.overcastCur },
      uTwilight: { value: 0.0 },
    };
    const mtnMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      uniforms: this.distantMountainUniforms,
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uNightMix;
        uniform float uOvercast;
        uniform float uTwilight;
        varying vec3 vLocalPos;

        float mHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float mNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float ridgedFbm(vec2 p) {
          float sum = 0.0;
          float amp = 0.52;
          float weight = 1.0;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            float n = 1.0 - abs(mNoise(p) * 2.0 - 1.0);
            n = n * n * weight;
            weight = clamp(n * 1.65, 0.25, 1.0);
            sum += n * amp;
            p = rot * p * 2.08 + vec2(5.2, 3.7);
            amp *= 0.48;
          }
          return sum;
        }
        float farProfile(vec2 dXZ) {
          float north = 1.0 - smoothstep(-0.78, 0.65, dXZ.y);
          float base = 0.072 + north * 0.118;
          float ridge = ridgedFbm(dXZ * 2.15 + vec2(3.1, 1.7));
          return base + ridge * (0.105 + north * 0.095);
        }
        float midProfile(vec2 dXZ) {
          float north = 1.0 - smoothstep(-0.78, 0.65, dXZ.y);
          float base = 0.036 + north * 0.056;
          float ridge = ridgedFbm(dXZ * 3.55 + vec2(-4.8, 6.2));
          return base + ridge * (0.064 + north * 0.044);
        }
        void main() {
          float rXZ = max(length(vLocalPos.xz), 0.001);
          vec2 dXZ = vLocalPos.xz / rXZ;
          float elev = (vLocalPos.y + rXZ * 0.28) / rXZ;

          float farH = farProfile(dXZ);
          float midH = midProfile(dXZ);
          float topH = max(farH, midH);
          if (elev > topH + 0.01) discard;

          vec2 tanXZ = vec2(-dXZ.y, dXZ.x);
          vec2 dEps = normalize(dXZ + tanXZ * 0.009);
          float north = 1.0 - smoothstep(-0.78, 0.65, dXZ.y);
          float dayScale = mix(1.0, 0.26, uNightMix);
          vec3 sunTint = mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.68, 0.44), uTwilight * (1.0 - uOvercast * 0.7));
          sunTint = mix(sunTint, vec3(0.56, 0.68, 0.88), uNightMix);
          vec3 shadowTint = mix(vec3(0.28, 0.37, 0.50), vec3(0.08, 0.12, 0.21), uNightMix);

          // Far snow-capped Dhauladhar / Pir Panjal peaks
          float farSlope = (farProfile(dEps) - farH) / 0.009;
          vec3 nFar = normalize(vec3(-dXZ.x * 0.52 - tanXZ.x * farSlope * 0.85, 0.68, -dXZ.y * 0.52 - tanXZ.y * farSlope * 0.85));
          float farLit = clamp(dot(nFar, normalize(uSunDir)) * 0.65 + 0.42, 0.0, 1.0) * (1.0 - uOvercast * 0.52);
          float farDetail = mNoise(dXZ * 18.0 + vec2(elev * 24.0, 1.9));
          vec3 farRock = mix(vec3(0.24, 0.27, 0.32), vec3(0.40, 0.42, 0.45), farDetail);
          float snowMask = smoothstep(farH - 0.085 - north * 0.055, farH - 0.012, elev + (farDetail - 0.5) * 0.028);
          snowMask = clamp(snowMask + smoothstep(0.55, 0.92, farDetail) * smoothstep(farH - 0.14, farH - 0.04, elev) * 0.42, 0.0, 1.0);
          vec3 farAlbedo = mix(farRock, vec3(0.92, 0.95, 0.99), snowMask);
          vec3 farCol = farAlbedo * mix(shadowTint, sunTint * dayScale, farLit);
          float farValleyMist = 1.0 - smoothstep(0.02, farH * 0.72, elev);
          farCol = mix(farCol, uFogColor, clamp(0.42 + farValleyMist * 0.36 + uOvercast * 0.16, 0.0, 0.92));

          // Mid conifer-forested Himalayan foothills
          float midSlope = (midProfile(dEps) - midH) / 0.009;
          vec3 nMid = normalize(vec3(-dXZ.x * 0.56 - tanXZ.x * midSlope * 0.75, 0.72, -dXZ.y * 0.56 - tanXZ.y * midSlope * 0.75));
          float midLit = clamp(dot(nMid, normalize(uSunDir)) * 0.62 + 0.40, 0.0, 1.0) * (1.0 - uOvercast * 0.55);
          float midDetail = mNoise(dXZ * 26.0 + vec2(elev * 30.0, -3.4));
          vec3 pineCol = mix(vec3(0.11, 0.18, 0.13), vec3(0.19, 0.27, 0.18), midDetail);
          vec3 midRock = vec3(0.26, 0.28, 0.29);
          vec3 midAlbedo = mix(pineCol, midRock, smoothstep(midH - 0.045, midH - 0.008, elev + (midDetail - 0.5) * 0.015) * (0.4 + north * 0.45));
          float midSnow = smoothstep(midH - 0.024, midH - 0.002, elev + (midDetail - 0.5) * 0.012) * north * 0.65;
          midAlbedo = mix(midAlbedo, vec3(0.86, 0.90, 0.95), midSnow);
          vec3 midCol = midAlbedo * mix(shadowTint, sunTint * dayScale, midLit);
          float midBaseMist = 1.0 - smoothstep(-0.01, 0.075, elev);
          midCol = mix(midCol, uFogColor, clamp(0.24 + midBaseMist * 0.48 + uOvercast * 0.18, 0.0, 0.88));

          float farAlpha = 1.0 - smoothstep(farH - 0.0025, farH + 0.0025, elev);
          float midAlpha = 1.0 - smoothstep(midH - 0.0025, midH + 0.0025, elev);
          vec3 col = mix(farCol, midCol, midAlpha);
          float alpha = max(farAlpha, midAlpha);
          col = mix(uFogColor, col, smoothstep(-0.08, 0.02, elev));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.distantMountainMesh = new THREE.Mesh(mtnGeo, mtnMat);
    this.distantMountainMesh.frustumCulled = false;
    this.distantMountainMesh.renderOrder = -1;
    this.distantMountainMesh.position.set(0, mtnRadius * 0.27, 0);
    this.scene.add(this.distantMountainMesh);

    const waterGeo = new THREE.PlaneGeometry(700, 700, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1b7c96,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.09,
      metalness: 0.42,
      transparent: true,
      opacity: 0.88,
    });
    waterMat.customProgramCacheKey = () => 'beas_water_v3';
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = { value: 0 };
      waterMat.userData.uWaterTime = shader.uniforms.uWaterTime;
      shader.vertexShader = `varying vec3 vWaterPos;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvWaterPos = position;`
      );
      shader.fragmentShader = `uniform float uWaterTime;\nvarying vec3 vWaterPos;\n${shader.fragmentShader}`.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float waveShad = sin(vWaterPos.x * 0.42 + uWaterTime * 1.9) * cos(vWaterPos.z * 0.36 - uWaterTime * 1.4);
        diffuseColor.rgb = mix(vec3(0.06, 0.34, 0.45), vec3(0.14, 0.54, 0.65), 0.5 + 0.5 * waveShad);`
      );
    };
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = WATER_LEVEL;
    this.waterMesh.updateMatrix();
    this.waterMesh.matrixAutoUpdate = false;
    this.scene.add(this.waterMesh);
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    gameAudio.volume = this.settings.masterVolume;
    gameAudio.sfxScale = Math.max(0, Math.min(1, next.audio.sfxVolume / 100));
    gameAudio.uiScale = Math.max(0, Math.min(1, next.audio.uiVolume / 100));
    gameAudio.voiceScale = Math.max(0, Math.min(1, next.audio.voiceVolume / 100));
    this.perspective = next.hudExtras.viewPerspective;
    this.activeScope = next.hudExtras.activeScope;
    this.applyQualitySettings();
    if (!this.settings.peekEnabled) {
      this.targetPeekLean = 0;
    }
  }

  public setQuality(next: QualityTier): void {
    this.settings.quality = next;
    this.applyQualitySettings();
  }

  public usesGpuPostProcessing(): boolean {
    return !this.isSoftwareGl && this.composer !== null;
  }

  private syncSunShadowBias(): void {
    if (!this.sunLight) return;
    const half = this.sunLight.shadow.camera.right || 68;
    const texelSize = (half * 2) / Math.max(256, this.currentShadowSize);
    this.sunLight.shadow.camera.near = 35;
    this.sunLight.shadow.camera.far = 310;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = Math.max(0.10, texelSize * 1.45);
    this.sunLight.shadow.camera.updateProjectionMatrix();
  }

  private applyQualitySettings(): void {
    const tier =
      this.settings.graphics?.tier ??
      (this.settings.quality === 'lite'
        ? 'smooth'
        : this.settings.quality === 'balanced'
        ? 'balanced'
        : 'hd');
    const style = this.settings.graphics?.style ?? 'classic';
    const cbMode = this.settings.graphics?.colorblindMode ?? 'normal';
    const aaMode = this.settings.graphics?.antiAliasing ?? '2x';
    const bright = THREE.MathUtils.clamp((this.settings.graphics?.brightness ?? 100) / 100, 0.65, 1.5);
    const isLite = tier === 'smooth' || this.settings.quality === 'lite' || this.isSoftwareGl;
    const renderMult = THREE.MathUtils.clamp((this.settings.graphics?.renderScale ?? 100) / 100, 0.65, 1);

    const inMatch = this.mode === 'playing';
    const maxDpr = this.isMobileDevice
      ? tier === 'uhd'
        ? 1.5
        : tier === 'hdr'
        ? 1.35
        : tier === 'hd'
        ? 1.2
        : tier === 'balanced'
        ? 1.1
        : 1.0
      : tier === 'uhd'
      ? 1.75
      : tier === 'hdr'
      ? 1.5
      : tier === 'hd'
      ? 1.35
      : tier === 'balanced'
      ? 1.25
      : 1.0;
    const baseDpr = isLite ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr);
    const dpr = Math.max(0.7, baseDpr * renderMult * this.adaptiveRenderScale);
    this.renderer.setPixelRatio(dpr);

    const shadowsOn = !isLite && this.settings.shadowsEnabled;
    this.renderer.shadowMap.enabled = shadowsOn;
    // Keep shadowMap.type independent of inMatch so entering/leaving matches never recompiles shaders
    this.renderer.shadowMap.type =
      this.isMobileDevice || (tier !== 'hdr' && tier !== 'uhd')
        ? THREE.PCFShadowMap
        : THREE.PCFSoftShadowMap;
    // Update shadow map every 2nd frame on mobile or active balanced/hd matches to halve GPU shadow pass cost
    this.renderer.shadowMap.autoUpdate = !(
      shadowsOn && (this.isMobileDevice || (inMatch && tier !== 'uhd' && tier !== 'hdr'))
    );
    if (shadowsOn) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.scene) {
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.fogColorCur);
        this.scene.fog.density = this.fogDensityCur;
      } else {
        this.scene.fog = new THREE.FogExp2(this.fogColorCur.getHex(), this.fogDensityCur);
      }
      this.scene.environmentIntensity =
        tier === 'uhd'
          ? 1.25
          : tier === 'hdr'
          ? 1.15
          : tier === 'hd'
          ? 1.0
          : tier === 'balanced'
          ? 0.88
          : 0.72;
    }

    if (this.sunLight) {
      this.sunLight.castShadow = shadowsOn;
      const desiredShadowSize =
        isLite || this.isMobileDevice
          ? 1024
          : tier === 'uhd' || tier === 'hdr'
          ? 2048
          : tier === 'hd'
          ? 1536
          : 1024;
      if (this.currentShadowSize !== desiredShadowSize) {
        this.currentShadowSize = desiredShadowSize;
        this.sunLight.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      const shadowHalf = this.isMobileDevice ? 40 : tier === 'balanced' ? 50 : 62;
      if (this.sunLight.shadow.camera.right !== shadowHalf) {
        this.sunLight.shadow.camera.left = -shadowHalf;
        this.sunLight.shadow.camera.right = shadowHalf;
        this.sunLight.shadow.camera.top = shadowHalf;
        this.sunLight.shadow.camera.bottom = -shadowHalf;
      }
      this.syncSunShadowBias();
    }

    this.glbController?.setCastShadow(shadowsOn);

    // Avoid forcing the 5-pass EffectComposer on smooth/balanced/mobile matches just for default 'colorful' style;
    // direct ACESFilmic rendering + native MSAA is ~2x faster and sharper during combat.
    const needsCustomGrade =
      cbMode !== 'normal' || style === 'movie' || style === 'soft' || style === 'realistic';
    const wantsComposer =
      !this.isSoftwareGl &&
      (inMatch
        ? this.isMobileDevice
          ? tier === 'uhd' || cbMode !== 'normal'
          : tier === 'hdr' || tier === 'uhd' || needsCustomGrade
        : this.isMobileDevice
        ? tier === 'hd' || tier === 'hdr' || tier === 'uhd' || cbMode !== 'normal'
        : tier !== 'smooth' || needsCustomGrade);
    if (wantsComposer && !this.composer && this.scene && this.camera && this.container) {
      this.initPostProcessing(
        Math.max(1, this.container.clientWidth),
        Math.max(1, this.container.clientHeight)
      );
    }
    const needsComposer = wantsComposer && this.composer !== null;
    this.composerEnabled = needsComposer;

    // Avoid double-applying brightness when GPU GradePass is active; add crisp punch in direct-rendered colorful matches
    const colorfulDirectBoost = !needsComposer && inMatch && style === 'colorful' ? 1.07 : 1.0;
    this.renderer.toneMappingExposure = needsComposer
      ? tier === 'uhd' || tier === 'hdr'
        ? 1.04
        : 1.00
      : (0.84 + bright * 0.22) * colorfulDirectBoost;

    if (this.bloomPass) {
      this.bloomPass.enabled =
        !isLite &&
        !this.adaptiveDisableBloom &&
        (tier === 'hd' || tier === 'hdr' || tier === 'uhd');
      this.bloomPass.strength = tier === 'uhd' ? 0.16 : tier === 'hdr' ? 0.13 : 0.09;
      this.bloomPass.radius = tier === 'uhd' ? 0.32 : 0.26;
      this.bloomPass.threshold = 1.24;
    }

    if (this.gradePass) {
      const styleIdx =
        style === 'colorful'
          ? 1
          : style === 'realistic'
          ? 2
          : style === 'soft'
          ? 3
          : style === 'movie'
          ? 4
          : 0;
      const cbIdx =
        cbMode === 'deuteranopia'
          ? 1
          : cbMode === 'protanopia'
          ? 2
          : cbMode === 'tritanopia'
          ? 3
          : 0;
      this.gradePass.uniforms.uStyle.value = styleIdx;
      this.gradePass.uniforms.uColorblind.value = cbIdx;
      this.gradePass.uniforms.uBrightness.value = bright;
      this.gradePass.uniforms.uVignette.value =
        style === 'movie' ? 0.2 : tier === 'hdr' || tier === 'uhd' ? 0.11 : 0.06;
      this.gradePass.uniforms.uSharpen.value = 0.0;
    }

    if (this.fxaaPass) {
      this.fxaaPass.enabled = !isLite && !this.adaptiveDisableBloom && aaMode !== 'close';
    }

    if (this.composer && this.container) {
      const cw = Math.max(1, this.container.clientWidth);
      const ch = Math.max(1, this.container.clientHeight);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(cw, ch);
      this.bloomPass?.resolution.set(Math.max(1, cw >> 1), Math.max(1, ch >> 1));
      this.gradePass?.uniforms.uResolution.value.set(cw * dpr, ch * dpr);
      this.fxaaPass?.uniforms['resolution'].value.set(
        1 / Math.max(1, cw * dpr),
        1 / Math.max(1, ch * dpr)
      );
    }
  }

  private triggerHaptic(ms: number, category: keyof Omit<VibrationSettings, 'enabled' | 'intensity'>): void {
    try {
      const v = this.settings.vibration;
      if (!v?.enabled || !v[category] || typeof navigator === 'undefined' || !navigator.vibrate) return;
      const mult = v.intensity === 'light' ? 0.65 : v.intensity === 'strong' ? 1.45 : 1.0;
      navigator.vibrate(Math.max(8, Math.round(ms * mult)));
    } catch {
      // ignore unsupported
    }
  }

  private createBestPetRig(
    petId: Exclude<PetId, 'none'>,
    variantId: PetVariantId,
    castShadow: boolean
  ): PetRig {
    if (hasCachedPetGlbTemplate(petId)) {
      const glbPet = new GlbPetAnimator(petId, variantId, castShadow);
      let lastTime = 0;
      return {
        petId,
        root: glbPet.root,
        setVariant: (v) => glbPet.setVariant(v),
        animate: (timeSec, anim, speedNorm = 0) => {
          const dt = lastTime > 0 ? Math.min(0.06, Math.max(0.001, timeSec - lastTime)) : 0.016;
          lastTime = timeSec;
          glbPet.animate(dt, timeSec, anim, speedNorm);
        },
        dispose: () => glbPet.dispose(),
      };
    }
    return createPetRig(petId, variantId, castShadow);
  }

  private rebuildPetRigs(): void {
    if (!this.scene) return;
    if (this.lobbyPetRig) {
      this.scene.remove(this.lobbyPetRig.root);
      this.lobbyPetRig.dispose?.();
      this.lobbyPetRig = null;
    }
    if (this.inGamePetRig) {
      this.scene.remove(this.inGamePetRig.root);
      this.inGamePetRig.dispose?.();
      this.inGamePetRig = null;
    }
    if (this.localPet !== 'none') {
      const isLite = this.settings.quality === 'lite' || this.isSoftwareGl;
      this.lobbyPetRig = this.createBestPetRig(this.localPet, this.localPetVariant, !isLite);
      this.attachSoftContactShadow(this.lobbyPetRig.root, 0.68, 0.78, 0.012, 0.56);
      this.lobbyPetRig.root.visible = this.mode === 'title' && this.lobbyStage === 'lobby' && !this.lobbyGarageRig?.root.visible;
      this.scene.add(this.lobbyPetRig.root);

      this.inGamePetRig = this.createBestPetRig(this.localPet, this.localPetVariant, false);
      this.inGamePetRig.root.visible = false;
      this.scene.add(this.inGamePetRig.root);
    }
  }

  public setLobbyStage(stage: 'splash' | 'login' | 'lobby'): void {
    const prevStage = this.lobbyStage;
    this.lobbyStage = stage;
    const showShowcase = this.mode === 'title' && stage === 'lobby';
    if (this.lobbyShowcaseGroup) {
      this.lobbyShowcaseGroup.visible = showShowcase;
    }
    if (!showShowcase) {
      if (this.lobbyGarageRig) this.lobbyGarageRig.root.visible = false;
      this.clearLobbyViewOffset();
      this.syncOpaqueLobbyWorldVisibility(false);
      if (this.skyDomeMesh) this.skyDomeMesh.visible = true;
      if (this.distantMountainMesh) this.distantMountainMesh.visible = true;
      if (this.terrainMesh) this.terrainMesh.visible = true;
      this.scene.environmentIntensity = 1.0;
    }
    if (this.localRig && this.mode === 'title') {
      this.localRig.setPosture('stand');
      this.localRig.setKnockState(false);
      this.localRig.setParachuteOpen(false);
      this.localRig.setUnarmed(false);
      this.localRig.setLobbyPose(showShowcase);
      this.applyLobbyGearLevels();
    }
    this.syncLobbySceneState();
    this.updateWeatherAtmosphere(10);
    if (showShowcase && prevStage !== 'lobby') {
      this.lobbyFocus = 'hero';
      gsap.killTweensOf(this.lobbyCamState);
      gsap.fromTo(
        this.lobbyCamState,
        {
          dist: 4.8,
          height: 1.85,
          camXOff: -0.05,
          lookXOff: 0.0,
          lookYOff: 1.08,
          fov: 54,
          heroScale: 0.94,
          rimIntensity: 1.45,
          goldEmissive: 0.35,
        },
        {
          dist: 3.72,
          height: 1.32,
          camXOff: 0.1,
          lookXOff: 0.08,
          lookYOff: 0.82,
          fov: 48,
          heroScale: 1,
          rimIntensity: 0.95,
          goldEmissive: 0.18,
          duration: 0.85,
          ease: 'power3.out',
          overwrite: 'auto',
        }
      );
    }
  }

  private clearLobbyViewOffset(): void {
    if (this.lastViewOffsetKey !== '') {
      this.camera?.clearViewOffset();
      this.camera?.updateProjectionMatrix();
      this.lastViewOffsetKey = '';
    }
  }

  private rebuildLobbyParkedVehicle(): void {
    if (!this.lobbyShowcaseGroup) return;
    if (this.lobbyParkedVehicleRig) {
      this.lobbyShowcaseGroup.remove(this.lobbyParkedVehicleRig.root);
      disposeObject3D(this.lobbyParkedVehicleRig.root);
      this.lobbyParkedVehicleRig = null;
    }
    const isLite = this.settings.quality === 'lite' || this.isSoftwareGl;
    const rig = createVehicleGroup(this.lobbyParkedVehicleKind, !isLite, this.lobbyParkedVehicleSkin);
    const isRidge = this.lobbyTheme === 'himachal_ridge';
    const carScale = isRidge ? 0.38 : 0.40;
    rig.root.scale.setScalar(carScale);
    rig.root.rotation.y = Math.PI - (isRidge ? 0.72 : 0.62);
    rig.root.updateMatrixWorld(true);
    // Measure wheel/chassis minY excluding hidden headlight beam cones (which extend far below y=0!)
    const excludeSet = new Set<THREE.Object3D>([...rig.headlightBeams, rig.smokeGroup]);
    const carBox = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    rig.root.traverse((obj) => {
      if (excludeSet.has(obj)) return;
      let ancestorExcluded = false;
      let p = obj.parent;
      while (p) {
        if (excludeSet.has(p)) {
          ancestorExcluded = true;
          break;
        }
        p = p.parent;
      }
      if (ancestorExcluded) return;
      if ((obj as THREE.Mesh).isMesh) {
        tmpBox.setFromObject(obj);
        carBox.union(tmpBox);
      }
    });
    const minY = Number.isFinite(carBox.min.y) ? carBox.min.y : 0;
    // Match exact top surface of each theme's floor (lobbyEnv sits at y=0.095; stationFloor top is +0.01 -> 0.105)
    const floorTopY =
      this.lobbyTheme === 'alpine_station'
        ? 0.106
        : isRidge
        ? 0.102
        : 0.099;
    const groundY = floorTopY - minY;
    if (isRidge) {
      rig.root.position.set(1.68, groundY, 1.56);
    } else {
      rig.root.position.set(1.56, groundY, 0.72);
    }
    this.attachSoftContactShadow(rig.root, 2.55, 4.9, Math.max(0.002, minY / carScale + 0.008), 0.78);
    rig.updateVisuals({
      speed: 0,
      steerAngle: 0.14,
      dt: 0.016,
      headlightsOn: this.lobbyCarHeadlightsOn,
      braking: false,
      hpRatio: 1,
      tyres: [true, true, true, true],
      inWater: false,
      isFlying: false,
      timeSec: this.elapsedSec,
    });
    this.lobbyShowcaseGroup.add(rig.root);
    this.lobbyParkedVehicleRig = rig;
  }

  public setLobbyCarHeadlights(on: boolean): void {
    this.lobbyCarHeadlightsOn = on;
    if (this.lobbyParkedVehicleRig) {
      this.lobbyParkedVehicleRig.updateVisuals({
        speed: 0,
        steerAngle: 0.14,
        dt: 0.016,
        headlightsOn: on,
        braking: false,
        hpRatio: 1,
        tyres: [true, true, true, true],
        inWater: false,
        isFlying: false,
        timeSec: this.elapsedSec,
      });
    }
  }

  private lobbyContactShadowTex: THREE.CanvasTexture | null = null;
  private attachSoftContactShadow(
    parent: THREE.Object3D,
    width: number,
    length: number,
    yOffset = 0.01,
    opacity = 0.58,
  ): void {
    if (!this.lobbyContactShadowTex) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
        g.addColorStop(0, 'rgba(0,0,0,0.92)');
        g.addColorStop(0.52, 'rgba(0,0,0,0.52)');
        g.addColorStop(0.82, 'rgba(0,0,0,0.16)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      }
      this.lobbyContactShadowTex = new THREE.CanvasTexture(c);
      this.lobbyContactShadowTex.userData.shared = true;
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({
        map: this.lobbyContactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = yOffset;
    mesh.renderOrder = -1;
    parent.add(mesh);
  }

  public setLobbyParkedVehicle(kind: VehicleKind, skinId?: string): void {
    const resolvedSkin = skinId ?? this.equippedVehicleSkins[kind] ?? DEFAULT_VEHICLE_SKIN;
    if (
      this.lobbyParkedVehicleRig &&
      this.lobbyParkedVehicleKind === kind &&
      this.lobbyParkedVehicleSkin === resolvedSkin
    ) {
      return;
    }
    if (this.lobbyParkedVehicleRig && this.lobbyParkedVehicleKind === kind) {
      this.lobbyParkedVehicleSkin = resolvedSkin;
      this.lobbyParkedVehicleRig.setSkin(resolvedSkin);
      return;
    }
    this.lobbyParkedVehicleKind = kind;
    this.lobbyParkedVehicleSkin = resolvedSkin;
    this.rebuildLobbyParkedVehicle();
    this.syncLobbySceneState();
  }

  private ensureLobbyXSuitVfx(xsuitId: string | undefined, level: number): void {
    if (!this.lobbyShowcaseGroup) return;
    const active = Boolean(xsuitId && xsuitId !== 'xsuit_none');
    const clampedLv = Math.max(1, Math.min(5, Math.floor(level || 1)));
    const nextKey = active ? `${xsuitId}:${clampedLv}` : '';
    if (nextKey === this.lobbyXSuitVfxKey) return;
    if (this.lobbyXSuitVfx) {
      this.lobbyShowcaseGroup.remove(this.lobbyXSuitVfx.group);
      this.lobbyXSuitVfx.dispose();
      this.lobbyXSuitVfx = null;
    }
    this.lobbyXSuitVfxKey = nextKey;
    if (active && xsuitId) {
      const isCompact = this.settings.quality === 'lite' || this.isSoftwareGl;
      const vfx = createXSuitStageVfx(xsuitId, clampedLv, isCompact);
      vfx.group.position.set(0, 0.095, 0);
      this.lobbyShowcaseGroup.add(vfx.group);
      this.lobbyXSuitVfx = vfx;
    }
  }

  private getEffectiveLobbySkins(): EquippedSkins {
    if (this.lobbyPreview?.equippedSkins) {
      return normalizeEquippedSkins({
        ...this.localEquippedSkins,
        ...this.lobbyPreview.equippedSkins,
      });
    }
    return this.localEquippedSkins;
  }

  private getEffectiveLobbyXSuitLevel(xsuitId?: string): number {
    if (this.lobbyPreview?.xSuitLevel !== undefined) {
      return Math.max(1, Math.min(5, Math.floor(this.lobbyPreview.xSuitLevel)));
    }
    if (!xsuitId || xsuitId === 'xsuit_none') return 1;
    return Math.max(1, Math.min(5, Math.floor(this.xSuitLevels[xsuitId] ?? 1)));
  }

  private applyEffectiveLobbyAppearance(): void {
    if (!this.localRig || this.mode !== 'title') return;
    const eq = this.getEffectiveLobbySkins();
    const creature = this.lobbyPreview?.creatureId ?? this.localCreature;
    const xsuitLv = this.getEffectiveLobbyXSuitLevel(eq.xsuit);
    this.localRig.setXSuitLevel?.(xsuitLv);
    this.localRig.setAppearance(this.localSkin, creature, eq);
    this.localRig.setFacePhoto(this.localFaceDataUrl);
    const weaponId = this.lobbyPreview?.weaponId ?? this.weapon;
    this.localRig.setWeaponVisual(weaponId, this.attachments);
    this.applyLobbyGearLevels();
    this.syncGlbLoadout();
    this.ensureLobbyXSuitVfx(eq.xsuit, xsuitLv);
    this.updateLobbyAuraVisuals();

    const wantPet = this.lobbyPreview?.petId ?? this.localPet;
    const wantVar = this.lobbyPreview?.petVariant ?? this.localPetVariant;
    const petKey = `${wantPet}:${wantVar}`;
    if (petKey !== this.lobbyPetPreviewKey) {
      this.lobbyPetPreviewKey = petKey;
      if (this.lobbyPetRig) {
        this.scene.remove(this.lobbyPetRig.root);
        this.lobbyPetRig.dispose?.();
        this.lobbyPetRig = null;
      }
      if (wantPet !== 'none') {
        const isLite = this.settings.quality === 'lite' || this.isSoftwareGl;
        this.lobbyPetRig = this.createBestPetRig(wantPet, wantVar, !isLite);
        this.attachSoftContactShadow(this.lobbyPetRig.root, 0.68, 0.78, 0.012, 0.56);
        this.scene.add(this.lobbyPetRig.root);
      }
    }
    this.syncLobbySceneState();
  }

  private syncLobbySceneState(): void {
    const showShowcase = this.mode === 'title' && this.lobbyStage === 'lobby';
    const isGarage = this.lobbyStageMode === 'garage' || Boolean(this.lobbyGarageRig?.root.visible);
    const isHangar = this.lobbyStageMode === 'hangar' && Boolean(this.lobbyInspectModel);
    const isForge = this.lobbyStageMode === 'xsuit_forge';
    const showLegacy = this.lobbyTheme === 'himachal_ridge' && this.lobbyStageMode === 'lobby';

    for (const obj of this.lobbyLegacyProps) {
      obj.visible = showLegacy;
    }
    if (this.lobbyEnv) {
      this.lobbyEnv.setTheme(this.lobbyTheme);
      this.lobbyEnv.setStageMode(isGarage ? 'garage' : this.lobbyStageMode);
      this.lobbyEnv.group.visible = showShowcase;
    }
    if (this.lobbyAuraRing && this.lobbyEnv?.isUsingBackdropPlate()) {
      this.lobbyAuraRing.visible = false;
    }
    if (this.lobbyInspectGroup) {
      this.lobbyInspectGroup.visible = showShowcase && isHangar;
    }
    const showHero = showShowcase && !isGarage && !isHangar;
    if (this.localRig && this.mode === 'title') {
      this.localRig.root.visible = showHero;
      this.localRig.gunGroup.visible = showHero && !isForge && !this.lobbyDisplayFlags.hideWeapon;
      this.localRig.setUnarmed(isForge);
    }
    if (this.lobbyPetRig) {
      this.lobbyPetRig.root.visible =
        showHero && !isForge && !this.lobbyDisplayFlags.hidePet;
    }
    if (this.lobbyParkedVehicleRig) {
      // Narrow floating Verdant Shrine runic dais has no courtyard driveway for a parked vehicle
      const hideOnDais =
        this.lobbyTheme === 'verdant_shrine' && Boolean(this.lobbyEnv?.isUsingBackdropPlate());
      this.lobbyParkedVehicleRig.root.visible =
        showHero &&
        !isForge &&
        !hideOnDais &&
        this.lobbyStageMode === 'lobby' &&
        !this.lobbyDisplayFlags.hideVehicle;
    }
    for (const slot of this.lobbyPartySlots) {
      slot.rig.root.visible = showHero && !isForge && this.lobbyDrawerOffset <= 0.01;
    }
    if (this.lobbyXSuitVfx) {
      this.lobbyXSuitVfx.group.visible = showHero;
    }
  }

  public setLobbyTheme(theme: LobbyThemeId): void {
    this.lobbyTheme = theme;
    this.lobbyEnv?.setTheme(theme);
    this.rebuildLobbyParkedVehicle();
    this.syncLobbySceneState();
    this.updateWeatherAtmosphere(10);
  }

  public setLobbyStageMode(mode: LobbyStageMode): void {
    const prev = this.lobbyStageMode;
    this.lobbyStageMode = mode;
    if (mode !== 'hangar' && this.lobbyInspectModel && this.lobbyInspectGroup) {
      this.lobbyInspectGroup.remove(this.lobbyInspectModel.group);
      this.lobbyInspectModel.dispose();
      this.lobbyInspectModel = null;
      this.lobbyInspectKey = '';
    }
    if (prev === 'xsuit_forge' && mode !== 'xsuit_forge') {
      this.lobbyXSuitVfxBurstUntil = 0;
      if (this.lobbyXSuitVfx) {
        this.lobbyXSuitVfx.group.visible = false;
      }
    }
    this.lobbyEnv?.setStageMode(mode);
    this.syncLobbySceneState();
    this.updateWeatherAtmosphere(10);
    if (prev !== mode) {
      if (mode === 'xsuit_forge') {
        this.lobbyYaw = 0.24;
        this.lobbyYawTarget = 0.24;
        gsap.to(this.lobbyCamState, {
          dist: 3.35,
          height: 1.42,
          camXOff: 0.16,
          lookXOff: 0.12,
          lookYOff: 1.06,
          fov: 48,
          duration: 0.65,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      } else if (mode === 'lobby') {
        this.setLobbyCameraFocus('hero');
      } else if (mode === 'hangar' && this.lobbyInspectModel) {
        const r = Math.max(1.25, this.lobbyInspectModel.defaultRadius * 1.18);
        gsap.to(this.lobbyCamState, {
          dist: r,
          height: this.lobbyInspectModel.targetY + 0.90,
          camXOff: 0,
          lookXOff: 0,
          lookYOff: this.lobbyInspectModel.targetY + 0.82,
          fov: 40,
          duration: 0.5,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
    }
  }

  public setLobbyDrawerOffset(normShiftX: number): void {
    this.lobbyDrawerOffset = THREE.MathUtils.clamp(normShiftX, -0.35, 0.35);
    this.syncLobbySceneState();
  }

  public setLobbyZoomFactor(factor: number): void {
    this.lobbyZoomFactor = THREE.MathUtils.clamp(factor, 0.65, 1.9);
  }

  public setLobbyDisplayFlags(flags: LobbyDisplayFlags): void {
    this.lobbyDisplayFlags = { ...flags };
    this.applyLobbyGearLevels();
    this.syncLobbySceneState();
  }

  public setLobbyPreviewOverrides(preview: LobbyPreviewOverrides | null): void {
    this.lobbyPreview = preview ? { ...preview } : null;
    if (preview?.accentHex) {
      this.lobbyEnv?.setAccentColor(preview.accentHex);
    }
    const spec = preview?.itemSpec ?? null;
    const nextInspectKey = spec ? JSON.stringify(spec) : '';
    if (nextInspectKey !== this.lobbyInspectKey && this.lobbyInspectGroup) {
      if (this.lobbyInspectModel) {
        this.lobbyInspectGroup.remove(this.lobbyInspectModel.group);
        this.lobbyInspectModel.dispose();
        this.lobbyInspectModel = null;
      }
      this.lobbyInspectKey = nextInspectKey;
      if (spec) {
        const built = buildRewardModel3D(spec);
        built.group.position.set(0, 0.85, 0);
        if (built.initialYaw !== undefined) {
          built.group.rotation.y = built.initialYaw;
        }
        this.lobbyInspectGroup.add(built.group);
        this.lobbyInspectModel = built;
        if (this.lobbyStageMode === 'hangar') {
          const r = Math.max(1.25, built.defaultRadius * 1.18);
          gsap.to(this.lobbyCamState, {
            dist: r,
            height: built.targetY + 0.90,
            camXOff: 0,
            lookXOff: 0,
            lookYOff: built.targetY + 0.82,
            fov: 40,
            duration: 0.45,
            ease: 'power3.out',
            overwrite: 'auto',
          });
        }
      }
    }
    this.applyEffectiveLobbyAppearance();
  }

  public triggerXSuitVfxBurst(kind: XSuitVfxBurstKind = 'pose'): void {
    const eq = this.getEffectiveLobbySkins();
    this.ensureLobbyXSuitVfx(eq.xsuit, this.getEffectiveLobbyXSuitLevel(eq.xsuit));
    if (this.lobbyXSuitVfx) {
      this.lobbyXSuitVfxBurstUntil = this.elapsedSec + 4.5;
      this.lobbyXSuitVfx.group.visible = true;
      this.lobbyXSuitVfx.triggerBurst(kind);
    }
    gsap.fromTo(
      this.lobbyCamState,
      { rimIntensity: 1.85, goldEmissive: 0.65 },
      { rimIntensity: 0.95, goldEmissive: 0.18, duration: 0.9, ease: 'power2.out', overwrite: 'auto' }
    );
  }

  public setLobbyPetAction(action: 'jump' | 'dance' | 'love'): void {
    this.lobbyPetAction = action;
    this.lobbyPetAnimUntil = this.elapsedSec + 2.4;
    if (action === 'jump') {
      gsap.fromTo(
        this.lobbyCamState,
        { petJumpY: 0 },
        { petJumpY: 0.36, duration: 0.24, yoyo: true, repeat: 1, ease: 'power2.out', overwrite: 'auto' }
      );
    }
  }

  public disableGlbAvatar(): void {
    this.glbController?.disableGlb();
    this.localRig?.setProceduralBodyVisible?.(true);
  }

  public getLobbyCameraFocus(): LobbyCameraFocus {
    return this.lobbyFocus;
  }

  public setLobbyCameraFocus(focus: LobbyCameraFocus): void {
    this.lobbyFocus = focus;
    const preset =
      focus === 'face'
        ? { dist: 1.55, height: 1.65, camXOff: 0.02, lookXOff: 0.0, lookYOff: 1.54, fov: 44 }
        : focus === 'weapon'
        ? { dist: 1.85, height: 1.24, camXOff: -0.18, lookXOff: 0.04, lookYOff: 1.15, fov: 46 }
        : focus === 'car'
        ? { dist: 4.85, height: 1.58, camXOff: 2.05, lookXOff: 1.95, lookYOff: 0.68, fov: 50 }
        : focus === 'pet'
        ? { dist: 2.05, height: 0.86, camXOff: -0.62, lookXOff: -0.74, lookYOff: 0.42, fov: 48 }
        : focus === 'wide'
        ? { dist: 5.2, height: 1.92, camXOff: 0.25, lookXOff: 0.15, lookYOff: 0.98, fov: 56 }
        : { dist: 3.72, height: 1.32, camXOff: 0.1, lookXOff: 0.08, lookYOff: 0.82, fov: 48 };

    gsap.to(this.lobbyCamState, {
      ...preset,
      duration: 0.68,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.fromTo(
      this.lobbyCamState,
      { rimIntensity: 1.4, goldEmissive: 0.32 },
      { rimIntensity: 0.95, goldEmissive: 0.18, duration: 0.65, ease: 'power2.out', overwrite: 'auto' }
    );
  }

  public previewGarageVehicle(kind: VehicleKind | null, skinId?: string): void {
    if (!kind) {
      if (this.lobbyGarageRig) {
        this.lobbyGarageRig.root.visible = false;
      }
      this.lobbyGarageKind = null;
      this.syncLobbySceneState();
      if (this.mode === 'title' && this.lobbyStage === 'lobby' && this.lobbyStageMode === 'lobby') {
        this.setLobbyCameraFocus('hero');
      }
      return;
    }

    const resolvedSkin = skinId ?? this.equippedVehicleSkins[kind] ?? DEFAULT_VEHICLE_SKIN;
    if (!this.lobbyGarageRig || this.lobbyGarageKind !== kind) {
      if (this.lobbyGarageRig) {
        this.scene.remove(this.lobbyGarageRig.root);
        disposeObject3D(this.lobbyGarageRig.root);
      }
      this.lobbyGarageRig = createVehicleGroup(kind, this.settings.quality !== 'lite', resolvedSkin);
      this.attachSoftContactShadow(this.lobbyGarageRig.root, 2.85, 5.4, 0.01, 0.72);
      this.lobbyGarageKind = kind;
      this.scene.add(this.lobbyGarageRig.root);
    } else {
      this.lobbyGarageRig.setSkin(resolvedSkin);
    }

    const pedX = this.lobbyShowcaseGroup?.position.x ?? 18;
    const usePlate = Boolean(this.lobbyEnv?.isUsingBackdropPlate());
    const pedY = (this.lobbyShowcaseGroup?.position.y ?? 14) + 0.095 + (usePlate ? 0.0 : 0.08);
    const pedZ = this.lobbyShowcaseGroup?.position.z ?? -14;
    this.lobbyGarageRig.root.position.set(pedX, pedY, pedZ);
    this.lobbyYaw = 0.0;
    this.lobbyYawTarget = 0.0;
    this.lobbyGarageRig.root.rotation.y = Math.PI + 0.48;
    this.lobbyGarageRig.root.scale.setScalar(kind === 'monster_truck' ? 0.68 : kind === 'motorcycle' || kind === 'moto_sidecar' ? 1.02 : 0.86);
    this.lobbyGarageRig.root.visible = this.mode === 'title' && this.lobbyStage === 'lobby';
    this.syncLobbySceneState();
    this.updateWeatherAtmosphere(10);

    gsap.to(this.lobbyCamState, {
      dist: kind === 'motorcycle' ? 4.3 : 5.4,
      height: 1.88,
      camXOff: 0.0,
      lookXOff: 0.0,
      lookYOff: 0.72,
      fov: 50,
      duration: 0.6,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

  public setLobbyParallax(normX: number, normY: number): void {
    if (this.mode !== 'title' || this.lobbyStage !== 'lobby') return;
    const clampedX = Math.max(-1, Math.min(1, normX));
    const clampedY = Math.max(-1, Math.min(1, normY));
    gsap.to(this.lobbyCamState, {
      parallaxX: clampedX * 0.24,
      parallaxY: -clampedY * 0.12,
      duration: 0.45,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  public triggerEquipFlourish(): void {
    if (this.mode !== 'title' || this.lobbyStage !== 'lobby') return;
    const baseSpin = this.lobbyCamState.spinOffset;
    gsap.fromTo(
      this.lobbyCamState,
      { spinOffset: baseSpin, heroScale: 1.06, rimIntensity: 4.1, goldEmissive: 0.85 },
      {
        spinOffset: baseSpin + Math.PI * 2,
        heroScale: 1,
        rimIntensity: 2.2,
        goldEmissive: 0.25,
        duration: 0.85,
        ease: 'power2.inOut',
        overwrite: 'auto',
      }
    );
  }

  private getCanvasNdc(clientX: number, clientY: number): boolean {
    const dom = this.renderer?.domElement;
    if (!dom) return false;
    const rect = dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    _lobbyPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _lobbyPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  public handleLobbyPointerMove(clientX: number, clientY: number): 'none' | 'hero' | 'pet' {
    if (this.mode !== 'title' || this.lobbyStage !== 'lobby') return 'none';
    const now = performance.now();
    if (now - this.lastHoverCastMs < 55) return this.lobbyHoverTarget;
    this.lastHoverCastMs = now;
    if (!this.getCanvasNdc(clientX, clientY)) return this.lobbyHoverTarget;

    _lobbyRaycaster.setFromCamera(_lobbyPointerNdc, this.camera);
    let nextTarget: 'none' | 'hero' | 'pet' = 'none';
    if (this.lobbyPetRig && this.lobbyPetRig.root.visible) {
      const petHits = _lobbyRaycaster.intersectObject(this.lobbyPetRig.root, true);
      if (petHits.length > 0) nextTarget = 'pet';
    }
    if (nextTarget === 'none' && this.localRig?.root.visible) {
      const heroHits = _lobbyRaycaster.intersectObject(this.localRig.root, true);
      if (heroHits.length > 0) nextTarget = 'hero';
    }

    if (nextTarget !== this.lobbyHoverTarget) {
      this.lobbyHoverTarget = nextTarget;
      gsap.to(this.lobbyCamState, {
        rimIntensity: nextTarget === 'none' ? 2.2 : 3.6,
        goldEmissive: nextTarget === 'none' ? 0.25 : 0.65,
        duration: 0.3,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
    return nextTarget;
  }

  public handleLobbyTap(
    clientX: number,
    clientY: number
  ): { target: 'hero' | 'pet' | 'ground' | 'none'; focus: LobbyCameraFocus } {
    if (this.mode !== 'title' || this.lobbyStage !== 'lobby') {
      return { target: 'none', focus: this.lobbyFocus };
    }
    if (!this.getCanvasNdc(clientX, clientY)) {
      return { target: 'none', focus: this.lobbyFocus };
    }

    _lobbyRaycaster.setFromCamera(_lobbyPointerNdc, this.camera);

    // 1. Check Companion Pet First
    if (this.lobbyPetRig && this.lobbyPetRig.root.visible) {
      const petHits = _lobbyRaycaster.intersectObject(this.lobbyPetRig.root, true);
      if (petHits.length > 0) {
        gameAudio.playPickup();
        this.lobbyPetAction = this.localPet === 'parrot' ? 'dance' : 'jump';
        this.lobbyPetAnimUntil = this.elapsedSec + 1.85;
        gsap.killTweensOf(this.lobbyCamState, 'petJumpY,petScale');
        const tl = gsap.timeline();
        tl.to(this.lobbyCamState, {
          petJumpY: 0.44,
          petScale: 1.14,
          rimIntensity: 3.8,
          goldEmissive: 0.75,
          duration: 0.22,
          ease: 'power2.out',
        }).to(this.lobbyCamState, {
          petJumpY: 0,
          petScale: 1,
          rimIntensity: 2.2,
          goldEmissive: 0.25,
          duration: 0.62,
          ease: 'elastic.out(1, 0.45)',
        });
        return { target: 'pet', focus: this.lobbyFocus };
      }
    }

    // 2. Check Hero Operator
    if (this.localRig?.root.visible) {
      const heroHits = _lobbyRaycaster.intersectObject(this.localRig.root, true);
      if (heroHits.length > 0) {
        gameAudio.playUiClick();
        const pedY = (this.lobbyShowcaseGroup?.position.y ?? 0) + 0.095;
        const hitRelY = heroHits[0].point.y - pedY;
        if (hitRelY > 1.38 && this.lobbyFocus !== 'face') {
          this.setLobbyCameraFocus('face');
          gsap.fromTo(
            this.lobbyCamState,
            { heroScale: 1.03 },
            { heroScale: 1, duration: 0.4, ease: 'back.out(2)', overwrite: 'auto' }
          );
        } else {
          const baseSpin = this.lobbyCamState.spinOffset;
          gsap.fromTo(
            this.lobbyCamState,
            { spinOffset: baseSpin, heroScale: 1.05, rimIntensity: 4.0, goldEmissive: 0.8 },
            {
              spinOffset: baseSpin + Math.PI * 2,
              heroScale: 1,
              rimIntensity: 2.2,
              goldEmissive: 0.25,
              duration: 0.82,
              ease: 'power2.inOut',
              overwrite: 'auto',
            }
          );
          gsap.fromTo(
            this.weaponSpringState,
            { inspectTilt: -0.26 },
            { inspectTilt: 0, duration: 0.65, ease: 'elastic.out(1, 0.55)', overwrite: 'auto' }
          );
        }
        return { target: 'hero', focus: this.lobbyFocus };
      }
    }

    // 3. Tapped empty mountain/ground while zoomed in -> return smoothly to Hero overview
    if (this.lobbyFocus !== 'hero') {
      gameAudio.playUiClick();
      this.setLobbyCameraFocus('hero');
      return { target: 'ground', focus: 'hero' };
    }
    return { target: 'none', focus: this.lobbyFocus };
  }

  public rotateLobbyYaw(deltaX: number): void {
    this.lobbyYawTarget += deltaX * 0.01;
  }

  public getGlbAvatarState(): GlbAvatarState {
    if (this.glbController) {
      return this.glbController.getState();
    }
    return {
      enabled: false,
      sourceType: 'builtin',
      sourceLabel: 'Built-in Operator',
      status: 'idle',
      clipNames: [],
      flip180: false,
    };
  }

  private syncGlbLoadout(): void {
    if (!this.glbController) return;
    const isMatchActive = this.mode === 'playing';
    const eq = isMatchActive ? this.localEquippedSkins : this.getEffectiveLobbySkins();
    const creature = isMatchActive
      ? this.localCreature
      : this.lobbyPreview?.creatureId ?? this.localCreature;
    const previewWeapon = !isMatchActive ? this.lobbyPreview?.weaponId : undefined;
    const armed = isMatchActive ? this.getArmedWeapon() : previewWeapon ?? this.weapon;
    const effectiveWeapon: WeaponId = armed ?? previewWeapon ?? this.weapon;
    const lobbyHelm =
      creature === 'survivor_classic' || eq.helmet !== DEFAULT_EQUIPPED_SKINS.helmet
        ? 3
        : 0;
    const lobbyBag = eq.bag !== DEFAULT_EQUIPPED_SKINS.bag ? 1 : 0;

    const xSuitId = eq.xsuit ?? 'xsuit_none';
    const xSuitLv = isMatchActive
      ? this.xSuitLevels[xSuitId] ?? 1
      : this.getEffectiveLobbyXSuitLevel(xSuitId);

    this.glbController.setLoadout({
      creatureId: creature,
      skinId: this.localSkin,
      equippedSkins: eq,
      xSuitLevel: xSuitLv,
      weaponId: effectiveWeapon,
      unarmed: isMatchActive && armed === null,
      attachments: this.attachments,
      vestLevel: isMatchActive ? this.vestLevel : 0,
      helmetLevel: isMatchActive ? this.helmetLevel : lobbyHelm,
      bagLevel: isMatchActive ? this.bagLevel : lobbyBag,
      faceDataUrl: this.localFaceDataUrl,
    });
  }

  private buildBoardingStairLiftGroup(): void {
    const group = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.78,
    });
    const darkDeckMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.55,
      metalness: 0.42,
    });
    const amberRailMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.45,
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Wheeled tow base at ground level (local Z: -5.4 -> +0.2)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 5.2), steelMat);
    chassis.position.set(0, 0.26, -2.5);
    group.add(chassis);
    for (const wx of [-1.18, 1.18]) {
      for (const wz of [-4.6, -0.5]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12), darkDeckMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.24, wz);
        group.add(wheel);
      }
    }

    // Inclined Stair-Lift deck spine & dual illuminated safety handrails
    const deckAngle = 0.22; // climbs ~1.18m over 5.3m toward +Z rear cargo ramp
    const spine = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 5.5), darkDeckMat);
    spine.position.set(0, 0.68, -2.55);
    spine.rotation.x = -deckAngle;
    group.add(spine);

    for (const sx of [-1.02, 1.02]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 5.55), amberRailMat);
      rail.position.set(sx, 1.48, -2.55);
      rail.rotation.x = -deckAngle;
      group.add(rail);

      for (const pz of [-4.9, -3.3, -1.7, -0.1]) {
        const tFrac = (pz + 5.1) / 5.2;
        const baseH = 0.2 + tFrac * 1.15;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.07), steelMat);
        post.position.set(sx, baseH + 0.42, pz);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), beaconMat);
        beacon.position.set(sx, baseH + 0.88, pz);
        group.add(post, beacon);
      }
    }

    // Moving escalator treads animated smoothly along the inclined deck during boarding
    this.boardingStairTreads = [];
    for (let i = 0; i < 8; i++) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.11, 0.42), steelMat);
      tread.userData.phaseIdx = i / 8;
      group.add(tread);
      this.boardingStairTreads.push(tread);
    }

    group.visible = false;
    this.scene.add(group);
    this.boardingStairRig = group;
  }

  private updateLobbyAuraVisuals(): void {
    const eq = this.localEquippedSkins;
    const xSpec =
      eq.xsuit && eq.xsuit !== 'xsuit_none'
        ? XSUIT_CATALOG.find((x) => x.id === eq.xsuit)
        : undefined;
    const outfitSpec = ALL_SKIN_CATALOG.find((s) => s.id === eq.outfit);
    const showAura = Boolean(xSpec) || outfitSpec?.rarity === 'Mythic' || outfitSpec?.rarity === 'Conqueror';
    const auraColor = xSpec?.accentHex ?? outfitSpec?.accentHex ?? 0x38bdf8;

    if (this.lobbyAuraRing && this.lobbyAuraMat) {
      this.lobbyAuraRing.visible = showAura && !(this.lobbyEnv?.isUsingBackdropPlate());
      this.lobbyAuraMat.color.setHex(auraColor);
    }
    if (this.lobbyAuraOrbs && this.lobbyAuraOrbsMat) {
      this.lobbyAuraOrbs.visible = false;
    }
    if (this.lobbyGoldEdgeMat && showAura) {
      this.lobbyGoldEdgeMat.emissive.setHex(auraColor);
    } else if (this.lobbyGoldEdgeMat) {
      this.lobbyGoldEdgeMat.emissive.setHex(0xb45309);
    }
  }

  public async loadSampleSoldierGlb(): Promise<boolean> {
    if (!this.glbController) return false;
    await preloadAllGlbTemplates();
    this.glbController.ensurePresetCreatureGlb(this.localCreature);
    this.syncGlbLoadout();
    return this.glbController.hasActiveModel();
  }

  public async uploadCustomGlbFile(file: File): Promise<boolean> {
    if (!this.glbController) return false;
    return this.glbController.loadFromFile(file);
  }

  public useBuiltinOperatorAvatar(): void {
    this.glbController?.useBuiltinOperator();
    this.syncGlbLoadout();
  }

  public toggleGlbFlip(): void {
    if (!this.glbController) return;
    const cur = this.glbController.getState();
    this.glbController.setFlip180(!cur.flip180);
  }

  private pausedForOverlay = false;

  public setPausedForOverlay(paused: boolean): void {
    this.pausedForOverlay = paused;
  }

  public setLocalAppearance(
    skinId: string,
    creatureId: CreatureId,
    faceDataUrl?: string,
    equippedSkins?: Partial<EquippedSkins>,
    petId?: PetId,
    petVariant?: PetVariantId,
    preferredWeapon?: WeaponId,
    attachments?: EquippedAttachments,
    vehicleSkins?: Record<string, string>,
    xSuitLevels?: Record<string, number>
  ): void {
    const prevSkin = this.localSkin;
    const prevCreature = this.localCreature;
    const prevSkinsJson = JSON.stringify(this.localEquippedSkins);

    const changed =
      prevSkin !== skinId ||
      prevCreature !== creatureId ||
      (preferredWeapon !== undefined && preferredWeapon !== this.weapon) ||
      (petId !== undefined && petId !== this.localPet) ||
      (petVariant !== undefined && petVariant !== this.localPetVariant) ||
      (equippedSkins !== undefined &&
        JSON.stringify(normalizeEquippedSkins(equippedSkins)) !== prevSkinsJson);

    const characterLookChanged =
      this.hasAppliedInitialAppearance &&
      (prevSkin !== skinId ||
        prevCreature !== creatureId ||
        (equippedSkins !== undefined &&
          JSON.stringify(normalizeEquippedSkins(equippedSkins)) !== prevSkinsJson));
    this.hasAppliedInitialAppearance = true;

    this.localSkin = skinId;
    this.localCreature = creatureId;
    if (faceDataUrl !== undefined) {
      this.localFaceDataUrl = faceDataUrl;
    }
    if (equippedSkins) {
      this.localEquippedSkins = normalizeEquippedSkins(equippedSkins);
      this.setCargoPlaneSkin?.(this.localEquippedSkins.plane);
    }
    if (xSuitLevels) {
      this.xSuitLevels = { ...xSuitLevels };
    }
    if (attachments) {
      this.attachments = { ...attachments };
      this.syncScopeAndModsFromAttachments();
    }
    if (vehicleSkins) {
      this.equippedVehicleSkins = { ...vehicleSkins };
      if (this.lobbyGarageRig && this.lobbyGarageKind && !this.lobbyGarageRig.root.visible) {
        this.lobbyGarageRig.setSkin(this.equippedVehicleSkins[this.lobbyGarageKind] ?? DEFAULT_VEHICLE_SKIN);
      }
    }
    const activeXSuitLv = this.getEffectiveLobbyXSuitLevel(this.localEquippedSkins.xsuit);
    this.localRig?.setXSuitLevel?.(activeXSuitLv);
    this.localRig?.setAppearance(skinId, creatureId, this.localEquippedSkins);
    this.localRig?.setFacePhoto(faceDataUrl);
    if (preferredWeapon && this.mode === 'title') {
      this.weapon = preferredWeapon;
      this.localRig?.setWeaponVisual(preferredWeapon, this.attachments);
    } else if (attachments && this.mode === 'title') {
      this.localRig?.setWeaponVisual(this.weapon, this.attachments);
    }

    if (petId !== undefined || petVariant !== undefined) {
      const nextPet = petId ?? this.localPet;
      const nextVar = petVariant ?? this.localPetVariant;
      const petChanged = nextPet !== this.localPet;
      this.localPet = nextPet;
      this.localPetVariant = nextVar;
      this.lobbyPetPreviewKey = `${nextPet}:${nextVar}`;
      if (petChanged || (!this.lobbyPetRig && nextPet !== 'none')) {
        this.rebuildPetRigs();
      } else {
        this.lobbyPetRig?.setVariant(nextVar);
        this.inGamePetRig?.setVariant(nextVar);
      }
    }

    if (this.mode === 'title' && this.lobbyStage === 'lobby') {
      this.localRig?.setLobbyPose(true);
      if (this.lobbyPreview) {
        this.applyEffectiveLobbyAppearance();
      } else {
        this.applyLobbyGearLevels();
        this.ensureLobbyXSuitVfx(this.localEquippedSkins.xsuit, activeXSuitLv);
        this.updateLobbyAuraVisuals();
        this.syncLobbySceneState();
      }
      if (this.lobbyPetRig && characterLookChanged && this.lobbyStageMode === 'lobby') {
        this.lobbyPetAction = 'jump';
        this.lobbyPetAnimUntil = this.elapsedSec + 1.1;
      }
      if (changed) {
        this.triggerEquipFlourish();
      }
    } else {
      this.updateLobbyAuraVisuals();
    }
    this.syncGlbLoadout();
  }

  private applyLobbyGearLevels(): void {
    if (!this.localRig) return;
    const eq = this.getEffectiveLobbySkins();
    const hasXSuit = Boolean(eq.xsuit && eq.xsuit !== 'xsuit_none');
    const previewingHelmet = Boolean(
      this.lobbyPreview?.equippedSkins?.helmet &&
        this.lobbyPreview.equippedSkins.helmet !== DEFAULT_EQUIPPED_SKINS.helmet
    );
    const showHelm =
      !this.lobbyDisplayFlags.hideHelmet &&
      (previewingHelmet ||
        (!hasXSuit &&
          (this.localCreature === 'survivor_classic' ||
            eq.helmet !== DEFAULT_EQUIPPED_SKINS.helmet)));
    const showBag =
      !this.lobbyDisplayFlags.hideBag &&
      !hasXSuit
        ? 1
        : 0;
    this.localRig.setGearLevels(0, showHelm ? 3 : 0, showBag, false);
    this.localRig.gunGroup.visible =
      this.lobbyStageMode !== 'xsuit_forge' && !this.lobbyDisplayFlags.hideWeapon;
    this.syncGlbLoadout();
  }

  private getRenderedTerrainHeightAt(x: number, z: number): number {
    if (!this.terrainHeights) return surfaceHeightAt(x, z);
    const half = this.terrainSize * 0.5;
    const segs = this.terrainSegs;
    const gx = THREE.MathUtils.clamp(((x + half) / this.terrainSize) * segs, 0, segs - 0.0001);
    const gz = THREE.MathUtils.clamp(((z + half) / this.terrainSize) * segs, 0, segs - 0.0001);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const stride = segs + 1;
    const h00 = this.terrainHeights[iz * stride + ix];
    const h10 = this.terrainHeights[iz * stride + ix + 1];
    const h01 = this.terrainHeights[(iz + 1) * stride + ix];
    const h11 = this.terrainHeights[(iz + 1) * stride + ix + 1];
    const triY =
      fx + fz <= 1
        ? h00 + fx * (h10 - h00) + fz * (h01 - h00)
        : h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
    return Math.max(triY, surfaceHeightAt(x, z) > triY && surfaceHeightAt(x, z) <= 0.12 ? 0.1 : triY);
  }

  private walkSurfaceHeightAt(x: number, z: number, currentY?: number): number {
    let y = Math.max(this.getRenderedTerrainHeightAt(x, z), 0.1);
    const padY = getFloorPadHeightAt(x, z, this.floorPads, currentY);
    if (padY !== null && padY > y) y = padY;
    const rockY = getRockSurfaceHeightAt(this.colliders, x, z, currentY);
    if (rockY !== null && rockY > y) y = rockY;
    const wallY = getClimbableSurfaceHeightAt(this.colliders, x, z, currentY);
    if (wallY !== null && wallY > y) y = wallY;
    return y;
  }

  public startMatch(params: {
    offline: boolean;
    matchMode: MatchModeId;
    modeVariant?: GameModeVariant;
    playerId: string;
    teamId?: string;
    playerName: string;
    playerLevel?: number;
    skinId: string;
    equippedSkins?: Partial<EquippedSkins>;
    creatureId: CreatureId;
    startingWeapon: WeaponId;
    petId?: PetId;
    petVariant?: PetVariantId;
    faceDataUrl?: string;
    dropZone: HimachalDistrict;
    matchPhase?: MatchPhase;
    phaseCountdownSec?: number;
    planeRoute?: { startX: number; startZ: number; endX: number; endZ: number; yaw: number };
    spawnOverride?: { x: number; y: number; z: number };
    initialLoot?: LootNodeState[];
    initialVehicles?: VehicleState[];
    initialDoors?: DoorSyncState[];
    attachments?: EquippedAttachments;
    vehicleSkins?: Record<string, string>;
    xSuitLevels?: Record<string, number>;
    leaderId?: string;
    followingLeader?: boolean;
    planeProgress?: number;
  }): void {
    this.isOffline = params.offline;
    this.modeVariant = params.modeVariant ?? 'classic';
    this.matchMode = params.matchMode;
    this.localPlayerId = params.playerId;
    this.localTeamId = params.teamId ?? 'team_player';
    this.jumpLeaderId = params.leaderId ?? params.playerId;
    this.followingJumpLeader = Boolean(
      params.followingLeader && this.jumpLeaderId && this.jumpLeaderId !== params.playerId
    );
    this.localName = params.playerName;
    this.localLevel = Math.max(1, Math.min(100, Math.round(params.playerLevel ?? 1)));
    this.matchTierName = getMatchTierForLevel(this.localLevel).name;
    this.setLocalAppearance(
      params.skinId,
      params.creatureId,
      params.faceDataUrl,
      params.equippedSkins,
      params.petId,
      params.petVariant,
      undefined,
      params.attachments,
      params.vehicleSkins,
      params.xSuitLevels
    );

    if (this.lobbyGarageRig) this.lobbyGarageRig.root.visible = false;
    this.lobbyGarageKind = null;
    this.lobbyPreview = null;
    this.lobbyStageMode = 'lobby';
    this.lobbyDrawerOffset = 0;
    this.lobbyZoomFactor = 1;
    this.clearLobbyViewOffset();
    if (this.lobbyInspectGroup) this.lobbyInspectGroup.visible = false;
    if (this.lobbyXSuitVfx) this.lobbyXSuitVfx.group.visible = false;
    this.syncOpaqueLobbyWorldVisibility(false);
    if (this.lobbyEnv) this.lobbyEnv.group.visible = false;
    if (this.skyDomeMesh) this.skyDomeMesh.visible = true;
    if (this.distantMountainMesh) this.distantMountainMesh.visible = true;
    if (this.terrainMesh) this.terrainMesh.visible = true;
    this.updateWeatherAtmosphere(10);
    this.localRig?.setLobbyPose(false);
    for (const slot of this.rigPool) {
      slot.rig.setLobbyPose(false);
    }
    if (this.lobbyShowcaseGroup) this.lobbyShowcaseGroup.visible = false;
    if (this.lobbyPetRig) this.lobbyPetRig.root.visible = false;
    for (const slot of this.lobbyPartySlots) {
      slot.rig.root.visible = false;
    }
    this.victoryActive = false;
    if (this.victoryPodiumGroup) this.victoryPodiumGroup.visible = false;

    const isTdm = this.modeVariant.startsWith('tdm_');
    const isTraining = this.modeVariant === 'training';
    const isClassicUnarmed = !isTdm && !isTraining;

    const route = params.planeRoute ?? createPlaneRoute();
    this.planeRouteSpec = route;
    this.planeStartX = route.startX;
    this.planeStartZ = route.startZ;
    this.planeEndX = route.endX;
    this.planeEndZ = route.endZ;
    this.planeYaw = route.yaw;
    this.planeProgress = isTdm || isTraining ? 1 : 0;
    const initPlane = evaluatePlaneTransform(route, this.planeProgress);
    this.planeX = initPlane.x;
    this.planeY = initPlane.y;
    this.planeZ = initPlane.z;
    this.planePitch = initPlane.pitch;
    this.planeRoll = initPlane.roll;
    this.planeApproachFactor = initPlane.approachFactor;
    this.planeRenderX = initPlane.x;
    this.planeRenderZ = initPlane.z;
    this.planeContrailAccum = 0;

    this.tdmBlueScore = 0;
    this.tdmRedScore = 0;
    this.tdmRespawnSec = 0;
    this.tdmRespawnQueue = [];
    this.lastTrainingHitDmg = null;
    this.markers = [];
    this.slideTimerSec = 0;
    this.autoSprinting = false;
    this.groundVx = 0;
    this.groundVz = 0;
    this.sprintDustAccum = 0;
    this.heldKeys.clear();
    this.mobileMoveX = 0;
    this.mobileMoveZ = 0;
    this.mouseDownLeft = false;
    this.mobileFiring = false;
    this.triggerReleasedSinceShot = true;
    this.burstShotsRemaining = 0;
    this.dragLookActive = false;
    this.revivingHeld = false;
    this.cantedActive = false;
    this.perspective = this.settings.hudExtras.viewPerspective;
    this.activeScope = this.settings.hudExtras.activeScope;
    this.vehicleHitCooldowns.clear();
    this.clearTrainingDummies();

    this.lastBoardingAudioStage = 'none';
    this.wasAirborne = false;
    this.landingImpactSec = 0;
    this.landingFlipSec = 0;
    this._teammateSlotMap.clear();
    this.localEliminated = false;
    this.spectating = false;
    this.spectateTargetId = null;
    this.syncWaitingForParty = false;
    this.canBeRecalled = false;
    this.recalledNotice = null;
    this.recalledNoticeTimerSec = 0;
    this.deadRecallableTeammatesCount = 0;
    this.recallWindowOpen = !isTdm && !isTraining;
    this.recallTowers = RECALL_TOWERS.map((t) => ({ ...t, ready: true, cooldownSec: 0 }));
    for (const rig of this.recallTowerRigs.values()) {
      rig.group.visible = !isTdm && !isTraining;
    }

    if (isTdm || isTraining) {
      this.matchPhase = 'plane';
      this.phaseTimerSec = 0;
      this.playersInPlane = 0;
    } else {
      this.matchPhase = params.matchPhase ?? 'warmup';
      this.phaseTimerSec = params.phaseCountdownSec ?? (this.matchPhase === 'boarding' ? BOARDING_SEC : WARMUP_SEC);
      this.playersInPlane = this.matchPhase === 'plane' ? 100 : 0;
      if (typeof params.planeProgress === 'number') {
        this.planeProgress = params.planeProgress;
      }
    }

    if (isTraining) {
      this.px = 0;
      this.pz = -12;
      this.py = this.walkSurfaceHeightAt(0, -12);
      this.yaw = 0;
    } else if (isTdm) {
      this.tdmArenaCenter =
        this.modeVariant === 'tdm_hangar'
          ? { x: 168, z: -152 }
          : this.modeVariant === 'tdm_ruins'
          ? { x: 0, z: -12 }
          : { x: -176, z: 36 };
      this.px = this.tdmArenaCenter.x - 18;
      this.pz = this.tdmArenaCenter.z;
      this.py = this.walkSurfaceHeightAt(this.px, this.pz);
      this.yaw = -Math.PI / 2;
    } else if (params.spawnOverride) {
      this.px = params.spawnOverride.x;
      this.pz = params.spawnOverride.z;
      this.py = params.spawnOverride.y;
      this.yaw = 0;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const rawX = Math.cos(ang) * 10;
      const rawZ = -12 + Math.sin(ang) * 10;
      const safe = this.resolveEntityCollisions(rawX, rawZ, this.walkSurfaceHeightAt(rawX, rawZ), 0.58);
      this.px = safe.x;
      this.pz = safe.z;
      this.py = this.walkSurfaceHeightAt(this.px, this.pz);
      this.yaw = 0;
    }
    this.visualPy = this.py;

    this.inPlane = !isTdm && !isTraining && this.matchPhase === 'plane';
    this.localJumpedFromPlane = false;
    this.planeEnteredAtSec = this.inPlane ? this.elapsedSec : -10;
    this.lastPlaneJumpMs = 0;
    this.lastDoorToggleMs = 0;
    this.pendingDoorLocks.clear();
    this.freefalling = false;
    this.parachuting = false;
    this.posture = 'stand';
    this.vy = 0;
    this.horizVx = 0;
    this.horizVz = 0;
    this.landingRollVx = 0;
    this.landingRollVz = 0;
    this.freefallDiveFactor = 0;
    this.skySteerBank = 0;
    this.chuteOpenSec = 0;
    this.skydivingSpeedKmh = 0;
    this.skydivingPitchMode = 'glide';
    this.localRig.setSkydivingMotion?.(0, 0, 0);
    this.pitch = -0.06;
    this.activeVehicleId = null;
    this.activeSeatIndex = 0;
    this.vehicleSpeed = 0;
    this.vehicleSteer = 0;
    this.vehicleFlyAltVel = 0;
    this.isSwimming = false;
    this.localRig.setSeated(false);
    this.localRig.setSwimming(false);
    this.hp = 100;
    this.kills = 0;
    this.localDamageDealt = 0;
    this.alive = true;
    this.knocked = false;
    this.bleedHp = 100;
    this.reviveTargetId = null;
    this.reviveProgress = 0;
    this.targetPeekLean = 0;
    this.peekLean = 0;
    this.outsideZoneAccum = 0;

    // Reset Gear: Classic BR drops empty-handed (0 guns, 0 vest/helmet/bag/meds/nades/attachments); TDM/Training spawn kitted
    if (isClassicUnarmed) {
      this.weaponSlots = { slot1: null, slot2: null, slot3: null };
      this.activeSlot = 0;
      this.weapon = params.startingWeapon;
      this.armor = 0;
      this.vestLevel = 0;
      this.helmetLevel = 0;
      this.helmetHp = 0;
      this.bagLevel = 0;
      this.hasScope4x = false;
      this.hasComp = false;
      this.hasExtMag = false;
      this.availableAttachments.clear();
      this.attachments = { optic: null, muzzle: null, grip: null, magazine: null, stock: null };
      this.jerryCans = 0;
      this.repairKits = 0;
      this.fragCount = 0;
      this.smokeCount = 0;
      this.molotovCount = 0;
      this.activeEmote = null;
      this.emoteRemainSec = 0;
      this.medkits = 0;
      this.firstAids = 0;
      this.bandages = 0;
      this.coolDrinks = 0;
      this.painkillers = 0;
      this.boost = 0;
      this.boostHealAccum = 0;
      this.reserveAmmo = 0;
      this.localRig.setUnarmed(true);
      this.localRig.setGearLevels(0, 0, 0, false);
    } else {
      const primary1 = PRIMARY_WEAPON_IDS.includes(params.startingWeapon) ? params.startingWeapon : 'm416lite';
      const primary2: WeaponId = primary1 === 'awm' ? 'm416lite' : 'kar98k';
      this.weaponSlots = { slot1: primary1, slot2: primary2, slot3: 'p92' };
      this.activeSlot = 1;
      this.weapon = primary1;
      const gearLvl = isTraining ? 3 : 2;
      const gearHp = isTraining ? 100 : 75;
      this.armor = gearHp;
      this.vestLevel = gearLvl;
      this.helmetLevel = gearLvl;
      this.helmetHp = gearHp;
      this.bagLevel = gearLvl;
      this.availableAttachments = new Set(ATTACHMENT_CATALOG.map((a) => a.id));
      this.attachments = {
        optic: params.attachments?.optic ?? 'red_dot',
        muzzle: params.attachments?.muzzle ?? 'compensator',
        grip: params.attachments?.grip ?? 'vertical_foregrip',
        magazine: params.attachments?.magazine ?? 'ext_quickdraw_mag',
        stock: params.attachments?.stock ?? 'tactical_stock',
      };
      this.syncScopeAndModsFromAttachments();
      this.jerryCans = isTraining ? 5 : 1;
      this.repairKits = isTraining ? 5 : 1;
      this.fragCount = isTraining ? 9 : 2;
      this.smokeCount = isTraining ? 9 : 2;
      this.molotovCount = isTraining ? 9 : 1;
      this.activeEmote = null;
      this.emoteRemainSec = 0;
      this.medkits = isTraining ? 9 : 2;
      this.firstAids = isTraining ? 9 : 3;
      this.bandages = isTraining ? 9 : 5;
      this.coolDrinks = isTraining ? 9 : 2;
      this.painkillers = isTraining ? 9 : 2;
      this.boost = 0;
      this.boostHealAccum = 0;
      this.reserveAmmo = isTraining ? 999 : 400;
      this.localRig.setUnarmed(false);
      this.localRig.setWeaponVisual(primary1, this.attachments);
      this.localRig.setGearLevels(gearLvl, gearLvl, gearLvl, true);
    }
    this.localDeathProgress = 0;
    this.localRig.setDeadState?.(false);
    this.localRig.setKnockState(false);
    this.localRig.setPosture('stand');
    this.localRig.setPeekLean(0);

    this.mags = this.buildFullMagMap();
    if (!isClassicUnarmed) {
      this.mags[this.weapon] = this.getEffectiveMagSize(this.weapon);
    }
    this.reloadTimerMs = 0;
    this.scoped = false;
    this.zoneStage = 1;
    this.zoneX = isTdm ? this.tdmArenaCenter.x : 0;
    this.zoneZ = isTdm ? this.tdmArenaCenter.z : 0;
    this.zoneRadius = isTdm ? 52 : ZONE_SCHEDULE_10MIN[0].startRadius;
    const dzTarget = HIMACHAL_DROP_ZONES[Math.floor(Math.random() * HIMACHAL_DROP_ZONES.length)];
    this.nextZoneX = isTdm ? this.tdmArenaCenter.x : dzTarget.x * 0.32;
    this.nextZoneZ = isTdm ? this.tdmArenaCenter.z : dzTarget.z * 0.32;
    this.nextZoneRadius = isTdm ? 52 : ZONE_SCHEDULE_10MIN[0].endRadius;
    this.spawnedDropStages.clear();
    this.redZone = { active: false, x: 0, z: 0, radius: 46, countdownSec: 32, timerSec: 0 };
    this.redZoneArtilleryAccum = 0;
    this.actorFootstepTrack.clear();
    this.gunfirePings = [];
    this.nearbyFootprints = [];
    this.lastKillEvent = null;
    this.damageFlashSec = 0;
    this.lastLocalHealMs = 0;
    this.matchElapsedSec = 0;
    this.suddenDeathTimerSec = 0;
    this.zoneClockSec = 0;
    this.zeroZoneTimerSec = 0;
    this.lastAliveCountTrack = isTdm ? 8 : 100;
    this.lastElimElapsedSec = 0;
    this.matchEndDispatched = false;
    this.botAiTick = 0;
    this.radarSyncAccum = 0;
    this.autoOpenedDoors.clear();

    for (const door of this.doors) {
      door.open = false;
      door.currentYaw = door.closedYaw;
      door.pivot.rotation.y = door.closedYaw;
    }
    if (params.initialDoors) {
      for (const ds of params.initialDoors) {
        const door = this.doorMap.get(ds.id);
        if (door) {
          door.open = ds.open;
          door.currentYaw = ds.open ? door.openYaw : door.closedYaw;
          door.pivot.rotation.y = door.currentYaw;
        }
      }
    }

    this.activeGrenades.forEach((g) => {
      this.scene.remove(g.mesh);
      g.mesh.geometry.dispose();
      (g.mesh.material as THREE.Material).dispose();
    });
    this.activeGrenades = [];
    this.activeFirePools.forEach((fp) => {
      this.scene.remove(fp.ring);
      fp.ring.geometry.dispose();
      (fp.ring.material as THREE.Material).dispose();
      this.scene.remove(fp.coreLight);
    });
    this.activeFirePools = [];
    this.activeEffects.forEach((e) => this.disposeGroupResources(e.group));
    this.activeEffects = [];
    this.dustPuffs.forEach((p) => {
      p.active = false;
      p.sprite.visible = false;
    });
    this.killWaves.forEach((w) => this.disposeGroupResources(w.group));
    this.killWaves = [];
    this.bloodPools.forEach((bp) => {
      this.scene.remove(bp);
      bp.geometry.dispose();
      (bp.material as THREE.Material).dispose();
    });
    this.bloodPools = [];

    if (this.matchPhase === 'boarding') {
      const runwayY = Math.max(AIRSTRIP_ELEVATION, this.walkSurfaceHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
      this.px = AIRSTRIP_CENTER_X;
      this.pz = AIRSTRIP_PLANE_Z - 13.2;
      this.py = this.walkSurfaceHeightAt(this.px, this.pz);
      this.visualPy = this.py;
      this.yaw = Math.PI;
      this.cargoPlaneGroup.visible = true;
      this.cargoPlaneGroup.position.set(AIRSTRIP_CENTER_X, runwayY + 2.05, AIRSTRIP_PLANE_Z);
      this.cargoPlaneGroup.rotation.set(0, 0, 0);
      this.setCargoPlaneRampOpen?.(true);
      if (this.boardingStairRig) {
        this.boardingStairRig.visible = true;
        this.boardingStairRig.position.set(AIRSTRIP_CENTER_X, runwayY, AIRSTRIP_PLANE_Z - 8.1);
      }
      this.lastBoardingAudioStage = 'boarding';
      gameAudio.playPilotAnnouncement('boarding');
    } else {
      this.cargoPlaneGroup.visible = this.inPlane;
      this.cargoPlaneGroup.rotation.set(0, this.planeYaw, 0);
      this.setCargoPlaneRampOpen?.(this.inPlane);
      if (this.boardingStairRig) {
        this.boardingStairRig.visible = false;
      }
    }
    this.localRig.root.visible = !this.inPlane && this.perspective === 'tpp';
    this.localRig.setParachuteOpen(false);
    this.zoneMesh.visible = !isTraining;
    this.nextZoneMesh.visible = !isTraining && !isTdm;
    this.redZoneMesh.visible = false;

    this.resetRigPool();
    this.clearLootMeshes();
    this.clearVehicles();
    this.clearAirDrops();

    if (isTraining) {
      this.offlineBots = [];
      this.totalCount = 1;
      this.aliveCount = 1;
      this.spawnTrainingTargets();
      this.spawnOfflineLoot();
      this.spawnOfflineVehicles();
    } else if (isTdm) {
      this.spawnTdmBots(this.tdmArenaCenter.x, this.tdmArenaCenter.z);
    } else if (params.offline) {
      this.spawnOfflineBots100(params.dropZone);
      this.spawnOfflineLoot();
      this.spawnOfflineVehicles();
    } else {
      params.initialLoot?.forEach((l) => this.addLootMesh(l));
      params.initialVehicles?.forEach((v) => this.upsertVehicle(v));
    }

    this.resetMovementInputs(true);
    this.vy = 0;
    this.horizVx = 0;
    this.horizVz = 0;
    this.mode = 'playing';
    this.syncGlbLoadout();
    this.emitHudNow();
  }

  public resetMovementInputs(clearAutoSprint = true): void {
    this.heldKeys.clear();
    this.mouseDownLeft = false;
    this.mobileFiring = false;
    this.dragLookActive = false;
    this.revivingHeld = false;
    this.mobileMoveX = 0;
    this.mobileMoveZ = 0;
    this.groundVx = 0;
    this.groundVz = 0;
    this.landingRollVx = 0;
    this.landingRollVz = 0;
    this.slideTimerSec = 0;
    if (clearAutoSprint) {
      this.autoSprinting = false;
    }
  }

  public setMode(mode: 'title' | 'playing' | 'paused' | 'ended'): void {
    const wasPlaying = this.mode === 'playing';
    this.mode = mode;
    if (wasPlaying !== (mode === 'playing')) {
      this.applyQualitySettings();
    }
    if (mode !== 'playing') {
      this.resetMovementInputs(true);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
    if (mode === 'title') {
      gsap.killTweensOf(this.weaponSpringState);
      this.weaponSpringState.drawDrop = 0;
      this.weaponSpringState.drawTilt = 0;
      this.weaponSpringState.recoilZ = 0;
      this.weaponSpringState.recoilPitch = 0;
      this.victoryActive = false;
      if (this.victoryPodiumGroup) this.victoryPodiumGroup.visible = false;
      if (this.inGamePetRig) this.inGamePetRig.root.visible = false;
      this.cargoPlaneGroup.visible = false;
      this.cargoPlaneGroup.rotation.set(0, 0, 0);
      if (this.boardingStairRig) this.boardingStairRig.visible = false;
      this.zoneMesh.visible = false;
      this.nextZoneMesh.visible = false;
      this.redZoneMesh.visible = false;
      this.clearAirDrops();
      this.resetRigPool();
      this.setLobbyStage(this.lobbyStage);
    }
  }

  private resetRigPool(): void {
    this._rigByActorId.clear();
    for (const slot of this.rigPool) {
      slot.assignedActorId = null;
      slot.lastParachute = undefined;
      slot.lastFreefall = undefined;
      slot.lastKnock = undefined;
      slot.lastPosture = undefined;
      slot.lastPeek = undefined;
      slot.lastTeamKey = undefined;
      slot.animAccum = 0;
      slot.rig.root.visible = false;
      slot.rig.setDeadState?.(false);
    }
    for (const g of this.dyingGhosts) {
      g.active = false;
      g.rig.root.visible = false;
    }
    this.lastAliveMap.clear();
    for (const sc of this.shellCasings) {
      sc.active = false;
      sc.mesh.visible = false;
    }
    this.offlineBots = [];
    this.remoteActors = [];
  }

  private clearLootMeshes(): void {
    for (const item of this.lootMeshes.values()) {
      this.scene.remove(item.group);
    }
    this.lootMeshes.clear();
    this.deathBoxCoords.clear();
  }

  private clearVehicles(): void {
    for (const v of this.vehicleMeshes.values()) {
      this.scene.remove(v.rig.root);
    }
    this.vehicleMeshes.clear();
  }

  private clearAirDrops(): void {
    for (const ad of this.airDropRigs.values()) {
      this.scene.remove(ad.rig.group);
    }
    this.airDropRigs.clear();
  }

  private upsertVehicle(v: VehicleState): void {
    let entry = this.vehicleMeshes.get(v.id);
    if (!entry) {
      const rig = createVehicleGroup(v.kind, this.settings.quality === 'hd', v.skinId);
      rig.root.position.set(v.x, v.y, v.z);
      rig.root.rotation.y = v.yaw;
      this.scene.add(rig.root);
      entry = { rig, state: { ...v }, speed: 0, steer: 0, flyAltVel: 0 };
      this.vehicleMeshes.set(v.id, entry);
    } else if (v.id !== this.activeVehicleId) {
      const cur = entry.state;
      if (v.skinId && v.skinId !== cur.skinId) {
        entry.rig.setSkin(v.skinId);
      }
      if (
        cur.x !== v.x ||
        cur.y !== v.y ||
        cur.z !== v.z ||
        cur.yaw !== v.yaw ||
        cur.hp !== v.hp ||
        cur.fuel !== v.fuel ||
        cur.driverId !== v.driverId ||
        cur.skinId !== v.skinId
      ) {
        Object.assign(cur, v);
      }
    }
  }

  private spawnOfflineVehicles(): void {
    const isTraining = this.modeVariant === 'training';
    if (isTraining) {
      const trainingShowcase: Array<{ kind: VehicleKind; x: number; z: number; yaw: number }> = [
        { kind: 'thar', x: -16, z: -20, yaw: 0.4 },
        { kind: 'monster_truck', x: -24, z: -20, yaw: 0.4 },
        { kind: 'coupe_rb', x: -16, z: -30, yaw: 0.4 },
        { kind: 'motorcycle', x: -24, z: -30, yaw: 0.4 },
        { kind: 'snowmobile', x: -32, z: -20, yaw: 0.4 },
        { kind: 'motor_glider', x: -34, z: -34, yaw: 0.2 },
        { kind: 'horse', x: -10, z: -28, yaw: 0.6 },
        { kind: 'pg117', x: riverCenterXAtZ(-12), z: -12, yaw: 0 },
      ];
      trainingShowcase.forEach((v, i) => {
        const y =
          VEHICLE_SPEC_MAP[v.kind]?.waterCapable && v.kind !== 'brdm2'
            ? WATER_LEVEL
            : surfaceHeightAt(v.x, v.z);
        this.upsertVehicle(this.buildDefaultVehicleState(`trn_veh_${i}`, v.kind, v.x, y, v.z, v.yaw));
      });
      return;
    }

    const landKindsByZone: Record<string, VehicleKind[]> = {
      Shimla: ['zima', 'snowbike', 'snowmobile'],
      Manali: ['snowmobile', 'thar', 'snowbike'],
      LahaulSpiti: ['snowmobile', 'zima', 'utv'],
      Kinnaur: ['thar', 'quad_atv', 'uaz_closed'],
      Kangra: ['uaz_open', 'mirado', 'dacia', 'coupe_rb'],
      Chamba: ['horse', 'mountain_bike', 'uaz_soft'],
      Mandi: ['pickup_open', 'tukshai', 'airboat'],
      Hamirpur: ['thar', 'rony', 'pickup_closed', 'moto_sidecar'],
      Bilaspur: ['airboat', 'mini_bus', 'utv'],
      Una: ['monster_truck', 'mirado_open', 'dacia'],
      Solan: ['buggy', 'motorcycle', 'quad_atv'],
      Sirmaur: ['buggy', 'thar', 'scooter'],
    };

    let idx = 0;
    HIMACHAL_DROP_ZONES.forEach((dz, zi) => {
      const choices = landKindsByZone[dz.id] ?? ['thar', 'uaz_closed', 'buggy'];
      for (let k = 0; k < 2; k++) {
        const kind = choices[k % choices.length];
        const rawX = dz.x + (k === 0 ? 18 : -16);
        const rawZ = dz.z + (k === 0 ? -14 : 16);
        const safePos = this.resolveEntityCollisions(rawX, rawZ, surfaceHeightAt(rawX, rawZ), 2.3);
        const y = this.walkSurfaceHeightAt(safePos.x, safePos.z);
        this.upsertVehicle(
          this.buildDefaultVehicleState(
            `off_veh_${idx++}`,
            kind,
            safePos.x,
            y,
            safePos.z,
            ((zi + k) * 0.9) % (Math.PI * 2)
          )
        );
      }
    });

    // Dedicated Airfield / Plateau Gliders + BRDM-2 + Horse + River/Lake Boats
    const specials: Array<{ kind: VehicleKind; x: number; z: number; water?: boolean }> = [
      { kind: 'motor_glider', x: 8, z: -108 },
      { kind: 'motor_glider', x: -162, z: 32 },
      { kind: 'brdm2', x: 42, z: -24 },
      { kind: 'monster_truck', x: -10, z: 42 },
      { kind: 'horse', x: -18, z: -14 },
      { kind: 'pg117', x: riverCenterXAtZ(-64), z: -64, water: true },
      { kind: 'aquarail', x: riverCenterXAtZ(18), z: 18, water: true },
      { kind: 'pg117', x: riverCenterXAtZ(116), z: 116, water: true },
      { kind: 'airboat', x: -54, z: 118, water: true },
      { kind: 'aquarail', x: -42, z: 108, water: true },
    ];
    for (const sp of specials) {
      const y = sp.water ? WATER_LEVEL : surfaceHeightAt(sp.x, sp.z);
      this.upsertVehicle(this.buildDefaultVehicleState(`off_veh_${idx++}`, sp.kind, sp.x, y, sp.z, 0.35));
    }
  }

  private spawnOfflineLoot(): void {
    const indoorPool: LootKind[] = [
      'bag2', 'bag3', 'vest2', 'vest3', 'helmet2', 'helmet3',
      'red_dot', 'holo_sight', 'scope_2x', 'scope_4x', 'scope_6x', 'compensator', 'suppressor',
      'vertical_foregrip', 'angled_foregrip', 'ext_quickdraw_mag', 'tactical_stock', 'cheek_pad',
      'frag', 'smoke', 'molotov', 'firstaid', 'medkit', 'painkiller', 'cooldrink', 'jerrycan', 'repairkit',
      'm416lite', 'akm47', 'scarl', 'beryl_m762', 'aug', 'kar98k', 'm24', 'sks', 'mini14',
      'ump45', 'vector', 'dbs', 'dp28', 'deagle', 'p18c', 'pan', 'machete',
    ];
    const outdoorPool: LootKind[] = [
      ...PRIMARY_WEAPON_IDS.slice(0, 26),
      'p92', 'deagle', 'skorpion', 'pan', 'crossbow', 'flare_gun',
      'firstaid', 'bandage', 'cooldrink', 'painkiller', 'medkit', 'jerrycan', 'repairkit',
      'vest1', 'vest2', 'helmet1', 'helmet2', 'ammo', 'bag1', 'bag2', 'frag', 'smoke', 'molotov',
      'red_dot', 'scope_2x', 'scope_3x', 'scope_4x', 'compensator', 'flash_hider', 'ext_mag', 'laser_sight', 'bullet_loop',
    ];
    let idx = 0;

    // 1. Indoor Pahadi House Loot (must open house doors to loot!)
    for (const spot of this.decorations.indoorSpots) {
      for (let j = 0; j < 2; j++) {
        this.addLootMesh({
          id: `off_loot_${idx}`,
          kind: indoorPool[(idx + j * 3) % indoorPool.length],
          x: spot.x + (j === 0 ? -1.1 : 1.1),
          y: spot.y,
          z: spot.z + (j === 0 ? -0.9 : 0.9),
          claimed: false,
        });
        idx++;
      }
    }

    // 2. Town Perimeter & Fuel Station Drop Crates
    for (const dz of HIMACHAL_DROP_ZONES) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.35;
        const dist = 10 + (i % 3) * 11;
        const x = Math.max(-248, Math.min(248, dz.x + Math.cos(ang) * dist));
        const z = Math.max(-248, Math.min(248, dz.z + Math.sin(ang) * dist));
        this.addLootMesh({
          id: `off_loot_${idx}`,
          kind: outdoorPool[idx % outdoorPool.length],
          x,
          z,
          claimed: false,
        });
        idx++;
      }
    }

    for (const fs of this.fuelStations) {
      this.addLootMesh({
        id: `off_loot_${idx++}`,
        kind: 'jerrycan',
        x: fs.x + 2.4,
        z: fs.z + 1.8,
        claimed: false,
      });
      this.addLootMesh({
        id: `off_loot_${idx++}`,
        kind: 'repairkit',
        x: fs.x - 2.4,
        z: fs.z + 1.8,
        claimed: false,
      });
    }
  }

  private getLootBeaconColor(kind: LootKind): number {
    if (kind === 'death_box' || kind === 'medkit' || kind === 'firstaid' || kind === 'bandage') return 0x10b981;
    if (kind === 'cooldrink' || kind === 'painkiller') return 0x06b6d4;
    if (kind === 'jerrycan') return 0xef4444;
    if (kind === 'repairkit') return 0xfacc15;
    if (
      kind === 'armor' ||
      kind === 'vest1' ||
      kind === 'vest2' ||
      kind === 'vest3' ||
      kind === 'helmet' ||
      kind === 'helmet1' ||
      kind === 'helmet2' ||
      kind === 'helmet3'
    ) {
      return 0x38bdf8;
    }
    if (kind === 'bag1' || kind === 'bag2' || kind === 'bag3') return 0xa855f7;
    if (kind === 'scope4x' || kind === 'comp' || kind === 'extmag' || getAttachmentSpec(kind as AttachmentId)) return 0x22d3ee;
    if (kind === 'frag' || kind === 'smoke' || kind === 'molotov') return 0xf97316;
    return 0xf59e0b;
  }

  public spawnLootFromServer(node: LootNodeState): void {
    this.addLootMesh(node);
  }

  private createGroundLootModel(kind: LootKind, beaconColor: number): THREE.Group {
    const item = new THREE.Group();
    const gunDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.82 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.86 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c3f18, roughness: 0.68, metalness: 0.08 });

    if (kind === 'jerrycan') {
      const can = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.42, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.25 })
      );
      can.position.y = 0.24;
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8), metalMat);
      spout.position.set(0.09, 0.48, 0);
      spout.rotation.z = -0.35;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), gunDarkMat);
      handle.position.set(-0.04, 0.47, 0);
      item.add(can, spout, handle);
      return item;
    }

    if (kind === 'repairkit') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.22, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.45 })
      );
      box.position.y = 0.14;
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.28), metalMat);
      latch.position.y = 0.18;
      const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.06), metalMat);
      wrench.position.y = 0.27;
      wrench.rotation.y = 0.35;
      item.add(box, latch, wrench);
      return item;
    }

    if (ALL_WEAPON_IDS.includes(kind as WeaponId)) {
      const wId = kind as WeaponId;
      const wSpec = WEAPON_SPECS[wId];
      const wMat = new THREE.MeshStandardMaterial({ color: wSpec.color, roughness: 0.36, metalness: 0.65 });
      if (wSpec.category === 'Melee') {
        if (wId === 'pan') {
          const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.04, 16), gunDarkMat);
          dish.position.set(0.1, 0.12, 0);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), woodMat);
          handle.position.set(-0.2, 0.12, 0);
          item.add(dish, handle);
        } else {
          const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.22, 8), woodMat);
          handle.rotation.z = Math.PI / 2;
          handle.position.set(-0.18, 0.14, 0);
          const guard = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.13, 0.04), metalMat);
          guard.position.set(-0.06, 0.14, 0);
          const blade = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.075, 0.016),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.94 })
          );
          blade.position.set(0.16, 0.14, 0);
          item.add(handle, guard, blade);
        }
      } else if (wSpec.category === 'Pistol' || wId === 'flare_gun' || wId === 'sawed_off') {
        const slide = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.065), wMat);
        slide.position.set(0.04, 0.17, 0);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.055), gunDarkMat);
        grip.position.set(-0.08, 0.08, 0);
        grip.rotation.z = 0.22;
        item.add(slide, grip);
      } else {
        const isSniper = isSniperCategory(wSpec.category);
        const isLmg = wSpec.category === 'LMG';
        const isWood = wId === 'akm47' || wId === 'kar98k' || wId === 'mosin_nagant' || wId === 'sks' || wId === 'dp28';
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.08), wMat);
        body.position.set(0, 0.16, 0);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, isSniper ? 0.62 : 0.44, 8), gunDarkMat);
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(isSniper ? 0.44 : 0.36, 0.18, 0);
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.065), isWood ? woodMat : gunDarkMat);
        stock.position.set(-0.34, 0.14, 0);
        item.add(body, barrel, stock);
        if (wId === 'crossbow' || wId === 'tactical_crossbow') {
          const bow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.62), metalMat);
          bow.position.set(0.26, 0.18, 0);
          item.add(bow);
        } else if (isLmg) {
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 10), metalMat);
          drum.rotation.x = Math.PI / 2;
          drum.position.set(0.05, 0.07, 0);
          item.add(drum);
        } else {
          const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.05), isWood ? woodMat : gunDarkMat);
          mag.position.set(0.08, 0.06, 0);
          mag.rotation.z = -0.18;
          item.add(mag);
        }
        if (isSniper) {
          const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 8), gunDarkMat);
          scope.rotation.z = Math.PI / 2;
          scope.position.set(0.04, 0.25, 0);
          item.add(scope);
        }
      }
      item.rotation.y = Math.random() * Math.PI * 2;
      return item;
    }

    if (kind === 'medkit' || kind === 'firstaid') {
      const w = kind === 'medkit' ? 0.56 : 0.44;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.24, w * 0.78),
        new THREE.MeshStandardMaterial({ color: kind === 'medkit' ? 0xf8fafc : 0xe2e8f0, roughness: 0.42 })
      );
      box.position.y = 0.15;
      const crossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.07), crossMat);
      c1.position.y = 0.275;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.24), crossMat);
      c2.position.y = 0.275;
      item.add(box, c1, c2);
      return item;
    }

    if (kind === 'bandage') {
      const rollMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
      const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12), rollMat);
      r1.rotation.z = Math.PI / 2;
      r1.position.set(-0.08, 0.12, 0.05);
      const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 12), rollMat);
      r2.rotation.z = Math.PI / 2;
      r2.position.set(0.1, 0.11, -0.06);
      item.add(r1, r2);
      return item;
    }

    if (kind === 'cooldrink' || kind === 'painkiller') {
      const col = kind === 'cooldrink' ? 0x06b6d4 : 0xd97706;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, kind === 'cooldrink' ? 0.34 : 0.28, 12),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: kind === 'cooldrink' ? 0.6 : 0.15 })
      );
      body.position.y = 0.2;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.09, 0.07, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      cap.position.y = 0.38;
      item.add(body, cap);
      return item;
    }

    if (kind === 'vest1' || kind === 'vest2' || kind === 'vest3' || kind === 'armor') {
      const vCol = kind === 'vest3' ? 0x1e293b : kind === 'vest2' ? 0x334155 : 0x78716c;
      const vMat = new THREE.MeshStandardMaterial({ color: vCol, roughness: 0.42, metalness: 0.45 });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.22), vMat);
      plate.position.y = 0.24;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.24), new THREE.MeshBasicMaterial({ color: beaconColor }));
      trim.position.y = 0.34;
      item.add(plate, trim);
      return item;
    }

    if (kind === 'helmet1' || kind === 'helmet2' || kind === 'helmet3' || kind === 'helmet') {
      const hCol = kind === 'helmet3' ? 0x1e293b : kind === 'helmet2' ? 0x365314 : 0x78716c;
      const hMat = new THREE.MeshStandardMaterial({ color: hCol, roughness: 0.34, metalness: 0.55 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hMat);
      dome.position.y = 0.14;
      item.add(dome);
      if (kind === 'helmet3') {
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), gunDarkMat);
        visor.position.set(0, 0.16, 0.21);
        item.add(visor);
      }
      return item;
    }

    if (kind === 'bag1' || kind === 'bag2' || kind === 'bag3') {
      const bCol = kind === 'bag3' ? 0x581c87 : kind === 'bag2' ? 0x3f6212 : 0x854d0e;
      const pack = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.18, 0.24, 6, 10),
        new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.62 })
      );
      pack.scale.set(1.2, 1, 0.72);
      pack.position.y = 0.24;
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), metalMat);
      pocket.position.set(0, 0.18, 0.15);
      item.add(pack, pocket);
      return item;
    }

    if (kind === 'frag' || kind === 'smoke' || kind === 'molotov') {
      const nade = new THREE.Mesh(
        kind === 'frag'
          ? new THREE.SphereGeometry(0.16, 10, 8)
          : kind === 'molotov'
          ? new THREE.CylinderGeometry(0.06, 0.1, 0.34, 10)
          : new THREE.CylinderGeometry(0.09, 0.09, 0.32, 10),
        new THREE.MeshStandardMaterial({
          color: kind === 'frag' ? 0x166534 : kind === 'molotov' ? 0xf97316 : 0x475569,
          emissive: kind === 'molotov' ? 0xea580c : 0x000000,
          emissiveIntensity: kind === 'molotov' ? 0.5 : 0,
          roughness: 0.4,
          metalness: 0.35,
        })
      );
      nade.position.y = 0.19;
      item.add(nade);
      return item;
    }

    const attSpec = getAttachmentSpec(kind as AttachmentId);
    if (kind === 'scope4x' || kind === 'comp' || kind === 'extmag' || attSpec) {
      const isMag = kind === 'extmag' || attSpec?.slot === 'magazine';
      const att = new THREE.Mesh(
        isMag
          ? new THREE.BoxGeometry(0.12, 0.32, 0.09)
          : new THREE.CylinderGeometry(0.075, 0.09, 0.34, 10),
        attSpec
          ? new THREE.MeshStandardMaterial({ color: attSpec.accentHex, roughness: 0.32, metalness: 0.65 })
          : gunDarkMat
      );
      if (!isMag) att.rotation.z = Math.PI / 2;
      att.position.y = 0.18;
      item.add(att);
      return item;
    }

    // Ammo Crate
    const ammoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.24, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.55, metalness: 0.35 })
    );
    ammoBox.position.y = 0.15;
    const brassStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.06, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 })
    );
    brassStrip.position.y = 0.28;
    item.add(ammoBox, brassStrip);
    return item;
  }

  private addLootMesh(node: LootNodeState): void {
    if (node.claimed || this.lootMeshes.has(node.id)) return;
    const group = new THREE.Group();
    const y = node.y ?? this.walkSurfaceHeightAt(node.x, node.z);
    group.position.set(node.x, y, node.z);

    if (node.kind === 'death_box') {
      const crateWoodMat = new THREE.MeshStandardMaterial({
        color: 0x5c3d22,
        map: this.textures.cedarTimber,
        roughness: 0.72,
        metalness: 0.14,
      });
      const cornerSteelMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.78,
      });
      const brassLockMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.25,
        metalness: 0.88,
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.72), crateWoodMat);
      box.position.y = 0.26;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.11, 0.76), crateWoodMat);
      lid.position.y = 0.53;
      const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.78), cornerSteelMat);
      strapL.position.set(-0.34, 0.31, 0);
      const strapR = strapL.clone();
      strapR.position.x = 0.34;
      const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.08), brassLockMat);
      padlock.position.set(0, 0.47, 0.38);
      const flareCan = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 10), cornerSteelMat);
      flareCan.position.set(0.26, 0.65, 0.14);
      const flareTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      flareTip.position.set(0.26, 0.76, 0.14);
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.13, 2.4, 10),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      beacon.position.y = 1.45;
      group.add(box, lid, strapL, strapR, padlock, flareCan, flareTip, beacon);
      this.deathBoxCoords.set(node.id, { x: node.x, y, z: node.z });
    } else {
      const beaconColor = this.getLootBeaconColor(node.kind);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.48, 0.04, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.3 })
      );
      pad.position.y = 0.025;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.48, 18),
        new THREE.MeshBasicMaterial({ color: beaconColor, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      const model = this.createGroundLootModel(node.kind, beaconColor);
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 1.35, 8),
        new THREE.MeshBasicMaterial({ color: beaconColor, transparent: true, opacity: 0.34 })
      );
      beacon.position.y = 0.72;
      group.add(pad, ring, model, beacon);
    }

    this.scene.add(group);
    this.lootMeshes.set(node.id, { group, data: node });
  }

  public markLootClaimed(lootId: string): void {
    const entry = this.lootMeshes.get(lootId);
    if (entry) {
      entry.data.claimed = true;
      this.scene.remove(entry.group);
      this.lootMeshes.delete(lootId);
      this.deathBoxCoords.delete(lootId);
    }
  }

  public syncDoorFromServer(doorId: string, open: boolean): void {
    const door = this.doorMap.get(doorId);
    if (!door) return;
    if (door.open === open && !this.pendingDoorLocks.has(doorId)) return;
    const now = performance.now();
    const lock = this.pendingDoorLocks.get(doorId);
    if (lock) {
      if (open === lock.open || now >= lock.untilMs) {
        this.pendingDoorLocks.delete(doorId);
      } else {
        // Ignore stale in-flight snapshot that disagrees with our recent toggle
        return;
      }
    }
    if (!door.open && open) {
      const dot = (this.px - door.doorX) * door.localPlusZX + (this.pz - door.doorZ) * door.localPlusZZ;
      door.openYaw = dot >= 0 ? Math.PI * 0.56 : -Math.PI * 0.56;
    }
    door.open = open;
  }

  private clearTrainingDummies(): void {
    for (const d of this.trainingDummies) {
      this.scene.remove(d.group);
    }
    this.trainingDummies = [];
    for (const p of this.trainingProps) {
      this.scene.remove(p);
    }
    this.trainingProps = [];
  }

  private buildTrainingTargetStand(moving: boolean): THREE.Group {
    const group = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.5 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.65), steelMat);
    base.position.y = 0.04;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.45, 8), steelMat);
    post.position.y = 0.74;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.92, 0.14),
      new THREE.MeshStandardMaterial({ color: moving ? 0xd97706 : 0xe2e8f0, roughness: 0.55 })
    );
    body.position.y = 1.24;
    const ringOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
    );
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.set(0, 1.28, 0.01);
    const ringInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.17, 14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
    );
    ringInner.rotation.x = Math.PI / 2;
    ringInner.position.set(0, 1.28, 0.012);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 })
    );
    head.position.y = 1.88;
    group.add(base, post, body, ringOuter, ringInner, head);
    return group;
  }

  private buildTrainingRangeBayProps(): THREE.Group {
    const bay = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.82 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.62 });
    const laneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0x857458, roughness: 0.92 });
    const anchorY = this.walkSurfaceHeightAt(0, -14);

    // Firing line shelter canopy just behind/above player spawn at (0, -14)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.24, 4.2), canopyMat);
    roof.position.set(0, anchorY + 3.4, -15.5);
    bay.add(roof);
    for (const px of [-7.4, 0, 7.4]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.28), woodMat);
      p.position.set(px, anchorY + 1.7, -17.2);
      bay.add(p);
    }

    // Firing benches & tactical lane distance posts
    for (const bx of [-4.5, 0, 4.5]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.8), sandMat);
      bench.position.set(bx, anchorY + 0.48, -19.5);
      bay.add(bench);
    }
    for (const dz of [-28, -42, -56, -72]) {
      const ly = this.walkSurfaceHeightAt(-13.5, dz);
      const ry = this.walkSurfaceHeightAt(13.5, dz);
      const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.35, 8), laneMat);
      lPost.position.set(-13.5, ly + 0.68, dz);
      const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.35, 8), laneMat);
      rPost.position.set(13.5, ry + 0.68, dz);
      bay.add(lPost, rPost);
    }
    return bay;
  }

  private spawnTrainingTargets(): void {
    const bayProps = this.buildTrainingRangeBayProps();
    this.scene.add(bayProps);
    this.trainingProps.push(bayProps);

    const specs = [
      { id: 'td_1', x: -6, z: -28, moving: false },
      { id: 'td_2', x: 6, z: -28, moving: false },
      { id: 'td_3', x: -10, z: -40, moving: true },
      { id: 'td_4', x: 10, z: -40, moving: true },
      { id: 'td_5', x: -4, z: -56, moving: false },
      { id: 'td_6', x: 4, z: -56, moving: true },
      { id: 'td_7', x: 0, z: -74, moving: false },
      { id: 'td_8', x: 14, z: -64, moving: true },
    ];
    for (const sp of specs) {
      const group = this.buildTrainingTargetStand(sp.moving);
      const y = this.walkSurfaceHeightAt(sp.x, sp.z);
      group.position.set(sp.x, y, sp.z);
      this.scene.add(group);
      this.trainingDummies.push({
        id: sp.id,
        group,
        homeX: sp.x,
        baseZ: sp.z,
        moving: sp.moving,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public getMapPreviewUrls(
    district: HimachalDistrict,
    onlyVariants?: GameModeVariant[]
  ): Partial<Record<GameModeVariant, string>> {
    const out: Partial<Record<GameModeVariant, string>> = {};
    if (this.disposed || this.contextLost || !this.renderer || !this.scene) return out;
    const gl = this.renderer.getContext();
    if (!gl || gl.isContextLost()) {
      this.contextLost = true;
      return out;
    }

    const width = 320;
    const height = 180;
    if (!this.previewRenderTarget) {
      this.previewRenderTarget = new THREE.WebGLRenderTarget(width, height, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
      });
    }
    if (!this.previewCamera) {
      this.previewCamera = new THREE.PerspectiveCamera(48, width / height, 0.5, 900);
    }

    const prevLocalVis = this.localRig?.root.visible ?? false;
    const prevShowcaseVis = this.lobbyShowcaseGroup?.visible ?? false;
    const prevPetVis = this.lobbyPetRig?.root.visible ?? false;
    const prevGarageVis = this.lobbyGarageRig?.root.visible ?? false;
    const prevLobbyEnvVis = this.lobbyEnv?.group.visible ?? false;
    const prevTerrainVis = this.terrainMesh?.visible ?? true;
    const prevSkyVis = this.skyDomeMesh?.visible ?? true;
    const prevMtnVis = this.distantMountainMesh?.visible ?? true;
    const prevBg = this.scene.background;
    const prevSkyPos = this.skyDomeMesh ? this.skyDomeMesh.position.clone() : null;
    const prevRenderTarget = this.renderer.getRenderTarget();

    let tempTrainingGroup: THREE.Group | null = null;
    const variants: GameModeVariant[] =
      onlyVariants && onlyVariants.length > 0
        ? onlyVariants
        : ['classic', 'tdm_warehouse', 'tdm_hangar', 'tdm_ruins', 'training'];
    const weatherTag = 'd_clear';

    try {
      if (this.localRig) this.localRig.root.visible = false;
      if (this.lobbyShowcaseGroup) this.lobbyShowcaseGroup.visible = false;
      if (this.lobbyPetRig) this.lobbyPetRig.root.visible = false;
      if (this.lobbyGarageRig) this.lobbyGarageRig.root.visible = false;
      if (this.lobbyEnv) this.lobbyEnv.group.visible = false;
      if (this.terrainMesh) this.terrainMesh.visible = true;
      if (this.skyDomeMesh) this.skyDomeMesh.visible = true;
      if (this.distantMountainMesh) this.distantMountainMesh.visible = true;
      this.scene.background = this.fogColorCur;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return out;

      const pixels = new Uint8Array(width * height * 4);
      const imageData = ctx.createImageData(width, height);
      const gammaLut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        gammaLut[i] = Math.min(255, Math.round(Math.pow(i / 255, 1 / 2.12) * 255));
      }

      for (const variant of variants) {
        if (this.disposed || this.contextLost || gl.isContextLost()) {
          this.contextLost = gl.isContextLost() || this.contextLost;
          break;
        }
        const cacheKey = `${variant}_${variant === 'classic' ? district : 'arena'}_${weatherTag}`;
        const cached = this.mapPreviewCache.get(cacheKey);
        if (cached) {
          out[variant] = cached;
          continue;
        }

        if (variant === 'classic') {
          const dz = HIMACHAL_DROP_ZONES.find((d) => d.id === district) ?? HIMACHAL_DROP_ZONES[0];
          const cy = groundHeightAt(dz.x, dz.z);
          this.previewCamera.position.set(dz.x + 28, cy + 25, dz.z + 34);
          this.previewCamera.lookAt(dz.x, cy + 3.5, dz.z);
        } else if (variant === 'tdm_warehouse') {
          const cy = groundHeightAt(-176, 36);
          this.previewCamera.position.set(-176 + 22, cy + 16.5, 36 + 26);
          this.previewCamera.lookAt(-176, cy + 3.2, 36);
        } else if (variant === 'tdm_hangar') {
          const cy = groundHeightAt(168, -152);
          this.previewCamera.position.set(168 + 31, cy + 14.5, -152 - 22);
          this.previewCamera.lookAt(168 + 6, cy + 4.2, -152 - 6);
        } else if (variant === 'tdm_ruins') {
          const cy = groundHeightAt(0, -12);
          this.previewCamera.position.set(19, cy + 12.5, -12 + 23);
          this.previewCamera.lookAt(0, cy + 2.0, -12 - 8);
        } else {
          if (this.trainingDummies.length === 0) {
            tempTrainingGroup = new THREE.Group();
            tempTrainingGroup.add(this.buildTrainingRangeBayProps());
            const previewTargets = [
              { x: -6, z: -28, moving: false },
              { x: 6, z: -28, moving: false },
              { x: -10, z: -40, moving: true },
              { x: 10, z: -40, moving: true },
              { x: -4, z: -56, moving: false },
              { x: 4, z: -56, moving: true },
            ];
            for (const pt of previewTargets) {
              const t = this.buildTrainingTargetStand(pt.moving);
              t.position.set(pt.x, this.walkSurfaceHeightAt(pt.x, pt.z), pt.z);
              tempTrainingGroup.add(t);
            }
            this.scene.add(tempTrainingGroup);
          }
          const cy = groundHeightAt(0, -14);
          this.previewCamera.position.set(8.5, cy + 6.2, -8);
          this.previewCamera.lookAt(0, cy + 1.4, -42);
        }

        if (this.skyDomeMesh) {
          this.skyDomeMesh.position.set(this.previewCamera.position.x, 0, this.previewCamera.position.z);
        }
        this.renderer.setRenderTarget(this.previewRenderTarget);
        this.renderer.clear();
        this.renderer.render(this.scene, this.previewCamera);
        this.renderer.readRenderTargetPixels(this.previewRenderTarget, 0, 0, width, height, pixels);

        if (tempTrainingGroup) {
          this.scene.remove(tempTrainingGroup);
          tempTrainingGroup = null;
        }

        const dst = imageData.data;
        const rowStride = width * 4;
        for (let y = 0; y < height; y++) {
          const srcRow = (height - 1 - y) * rowStride;
          const dstRow = y * rowStride;
          for (let x = 0; x < width; x++) {
            const si = srcRow + x * 4;
            const di = dstRow + x * 4;
            dst[di] = gammaLut[pixels[si]];
            dst[di + 1] = gammaLut[pixels[si + 1]];
            dst[di + 2] = gammaLut[pixels[si + 2]];
            dst[di + 3] = 255;
          }
        }
        ctx.putImageData(imageData, 0, 0);
        const url = canvas.toDataURL('image/jpeg', 0.85);
        this.mapPreviewCache.set(cacheKey, url);
        out[variant] = url;
      }
    } catch {
      // Fallback safely if offscreen readback fails
    } finally {
      if (tempTrainingGroup) this.scene.remove(tempTrainingGroup);
      if (this.localRig) this.localRig.root.visible = prevLocalVis;
      if (this.lobbyShowcaseGroup) this.lobbyShowcaseGroup.visible = prevShowcaseVis;
      if (this.lobbyPetRig) this.lobbyPetRig.root.visible = prevPetVis;
      if (this.lobbyGarageRig) this.lobbyGarageRig.root.visible = prevGarageVis;
      if (this.lobbyEnv) this.lobbyEnv.group.visible = prevLobbyEnvVis;
      if (this.terrainMesh) this.terrainMesh.visible = prevTerrainVis;
      if (this.skyDomeMesh) this.skyDomeMesh.visible = prevSkyVis;
      if (this.distantMountainMesh) this.distantMountainMesh.visible = prevMtnVis;
      this.scene.background = prevBg;
      if (this.skyDomeMesh && prevSkyPos) this.skyDomeMesh.position.copy(prevSkyPos);
      if (!this.contextLost && !gl.isContextLost()) {
        this.renderer.setRenderTarget(prevRenderTarget);
      }
    }

    return out;
  }

  private spawnTdmBots(cx: number, cz: number): void {
    const blueNames = ['ShimlaAlpha', 'KulluViper', 'SolangGhost'];
    const redNames = ['KangraReaper', 'SpitiFury', 'MandiSniper', 'ChambaTitan'];
    const bots: LocalBotState[] = [];
    for (let i = 0; i < 3; i++) {
      const bx = cx - 18 + (i - 1) * 4;
      const bz = cz + (i - 1) * 6;
      bots.push({
        id: `tdm_blue_${i}`,
        teamId: this.localTeamId,
        name: blueNames[i],
        district: 'Kangra',
        skinId: COSMETIC_CATALOG[i % COSMETIC_CATALOG.length].id,
        equippedSkins: { ...DEFAULT_EQUIPPED_SKINS, outfit: 'outfit_shimla_coat' },
        level: this.localLevel,
        creatureId: CREATURE_CATALOG[i % CREATURE_CATALOG.length].id,
        isBot: true,
        x: bx,
        y: this.walkSurfaceHeightAt(bx, bz),
        z: bz,
        yaw: -Math.PI / 2,
        hp: 100,
        armor: 75,
        vestLevel: 2,
        helmetLevel: 2,
        helmetHp: 75,
        alive: true,
        knocked: false,
        bleedHp: 100,
        parachuting: false,
        inPlane: false,
        posture: 'stand',
        inVehicleId: null,
        weapon: ALL_WEAPON_IDS[i % 4],
        peekLean: 0,
        kills: 0,
        targetX: cx + 10,
        targetZ: cz + (i - 1) * 8,
        fireCooldownMs: 650,
        botJumpProgress: 0,
        zoneDmgAccum: 0,
        stuckSec: 0,
      });
    }
    for (let i = 0; i < 4; i++) {
      const rx = cx + 18;
      const rz = cz + (i - 1.5) * 6;
      bots.push({
        id: `tdm_red_${i}`,
        teamId: 'team_tdm_red',
        name: redNames[i],
        district: 'Kangra',
        skinId: COSMETIC_CATALOG[(i + 1) % COSMETIC_CATALOG.length].id,
        equippedSkins: { ...DEFAULT_EQUIPPED_SKINS, outfit: 'outfit_royal_shera' },
        level: this.localLevel,
        creatureId: CREATURE_CATALOG[(i + 1) % CREATURE_CATALOG.length].id,
        isBot: true,
        x: rx,
        y: this.walkSurfaceHeightAt(rx, rz),
        z: rz,
        yaw: Math.PI / 2,
        hp: 100,
        armor: 75,
        vestLevel: 2,
        helmetLevel: 2,
        helmetHp: 75,
        alive: true,
        knocked: false,
        bleedHp: 100,
        parachuting: false,
        inPlane: false,
        posture: 'stand',
        inVehicleId: null,
        weapon: ALL_WEAPON_IDS[(i + 1) % 5],
        peekLean: 0,
        kills: 0,
        targetX: cx - 10,
        targetZ: cz + (i - 1.5) * 7,
        fireCooldownMs: 750,
        botJumpProgress: 0,
        zoneDmgAccum: 0,
        stuckSec: 0,
      });
    }
    this.offlineBots = bots;
    this.totalCount = 8;
    this.aliveCount = 8;
  }

  private spawnOfflineBots100(_playerDropZone: HimachalDistrict): void {
    const names = [
      'ShimlaRanger', 'ManaliYeti', 'KangraFalcon', 'UnaStriker', 'HamirpurViper',
      'SujanpurKing', 'SolangSniper', 'KulluShadow', 'MandiHawk', 'ChambaWolf',
      'SpitiNomad', 'PalampurAce', 'KinnaurFox', 'DalhousieScout', 'NahanTiger',
    ];
    const modeSpec = MATCH_MODES.find((m) => m.id === this.matchMode) ?? MATCH_MODES[0];
    const teammateBots = Math.max(0, modeSpec.playerTeamSize - 1);

    const tier = getMatchTierForLevel(this.localLevel);
    const pickBotSkins = (seed: number): EquippedSkins => {
      const pick = (cat: keyof EquippedSkins, offset: number): string => {
        const pool = ALL_SKIN_CATALOG.filter(
          (s) => s.category === cat && ((s.unlockLevel ?? 1) <= Math.max(8, this.localLevel + 10) || this.localLevel >= 36)
        );
        return pool.length > 0 ? pool[(seed + offset) % pool.length].id : DEFAULT_EQUIPPED_SKINS[cat] ?? 'veh_factory';
      };
      return {
        outfit: pick('outfit', 1),
        gun: pick('gun', 2),
        bag: pick('bag', 3),
        helmet: pick('helmet', 4),
        cap: pick('cap', 5),
        pants: pick('pants', 6),
        parachute: pick('parachute', 7),
      };
    };

    this.offlineBots = Array.from({ length: 99 }, (_, i) => {
      const isMate = i < teammateBots;
      const teamIdx = isMate ? 0 : Math.floor((i - teammateBots) / modeSpec.enemyTeamSize) + 1;
      const dz = HIMACHAL_DROP_ZONES[teamIdx % HIMACHAL_DROP_ZONES.length];
      // Start bots in wider perimeter rings around Warmup Island so they never spawn crowding the player
      const warmAng = (i * 2.399) % (Math.PI * 2);
      const warmDist = 9.5 + (i % 17) * 1.5;
      let rawX = Math.cos(warmAng) * warmDist;
      let rawZ = -12 + Math.sin(warmAng) * warmDist;
      const dToPlayer = Math.hypot(rawX - this.px, rawZ - this.pz);
      if (dToPlayer < 3.4) {
        const pushAng = Math.atan2(rawZ - this.pz, rawX - this.px) || warmAng;
        rawX = this.px + Math.cos(pushAng) * 3.6;
        rawZ = this.pz + Math.sin(pushAng) * 3.6;
      }
      const rawY = this.walkSurfaceHeightAt(rawX, rawZ);
      const safeWarm = this.resolveEntityCollisions(rawX, rawZ, rawY, 0.58);
      const sy = this.walkSurfaceHeightAt(safeWarm.x, safeWarm.z);
      const botLevel = Math.max(1, Math.min(100, this.localLevel + ((i % 7) - 3)));

      return {
        id: `off_bot_${i}`,
        teamId: isMate ? this.localTeamId : `team_ai_${teamIdx}`,
        name: isMate
          ? `Squad_${names[i % names.length].slice(0, 7)}`
          : `${names[i % names.length]}${Math.floor(i / names.length) || ''}`,
        district: dz.id,
        skinId: COSMETIC_CATALOG[i % COSMETIC_CATALOG.length].id,
        equippedSkins: pickBotSkins(i),
        level: botLevel,
        creatureId: CREATURE_CATALOG[i % CREATURE_CATALOG.length].id,
        isBot: true,
        x: safeWarm.x,
        y: sy,
        z: safeWarm.z,
        yaw: warmAng,
        hp: 100,
        armor: 0,
        vestLevel: 0,
        helmetLevel: 0,
        helmetHp: 0,
        alive: true,
        knocked: false,
        bleedHp: 100,
        freefalling: false,
        parachuting: false,
        inPlane: false,
        posture: 'stand',
        inVehicleId: null,
        weapon: ALL_WEAPON_IDS[i % ALL_WEAPON_IDS.length],
        peekLean: 0,
        kills: 0,
        targetX: (Math.random() - 0.5) * 32,
        targetZ: -12 + (Math.random() - 0.5) * 32,
        fireCooldownMs: tier.botReactionMs + (i % 15) * 160,
        botJumpProgress:
          i % 7 === 0
            ? 0.996
            : Math.min(0.94, PLANE_JUMP_LOCK_SEC / PLANE_SEC + 0.02 + ((teamIdx * 0.137 + (i % 5) * 0.02) % 0.65)),
        zoneDmgAccum: 0,
        stuckSec: 0,
        damageDealt: 0,
        campSpot: null,
        campTimerSec: 0,
      };
    });
    this.totalCount = 100;
    this.aliveCount = 100;
  }

  public applyServerSnapshot(snapshot: RoomSnapshot): void {
    if (this.isOffline || this.mode !== 'playing') return;
    const prevPhase = this.matchPhase;
    this.matchMode = snapshot.mode;
    if (snapshot.modeVariant) this.modeVariant = snapshot.modeVariant;
    if (typeof snapshot.tdmBlueScore === 'number') this.tdmBlueScore = snapshot.tdmBlueScore;
    if (typeof snapshot.tdmRedScore === 'number') this.tdmRedScore = snapshot.tdmRedScore;
    if (snapshot.matchTierName) this.matchTierName = snapshot.matchTierName;
    this.matchPhase = snapshot.matchPhase;
    const phaseChanged = prevPhase !== snapshot.matchPhase;
    if (phaseChanged) {
      this.phaseTimerSec = snapshot.phaseCountdownSec;
    } else if (this.matchPhase === 'boarding' || this.matchPhase === 'plane') {
      const timerDiff = snapshot.phaseCountdownSec - this.phaseTimerSec;
      if (Math.abs(timerDiff) > 0.35) {
        this.phaseTimerSec += timerDiff * 0.25;
      }
    } else {
      this.phaseTimerSec = snapshot.phaseCountdownSec;
    }
    if (phaseChanged || this.matchPhase !== 'plane') {
      this.planeProgress = snapshot.planeProgress;
    } else {
      const progDiff = snapshot.planeProgress - this.planeProgress;
      if (Math.abs(progDiff) > 0.01) {
        this.planeProgress += progDiff * 0.22;
      }
    }
    this.planeStartX = snapshot.planeStartX;
    this.planeStartZ = snapshot.planeStartZ;
    this.planeEndX = snapshot.planeEndX;
    this.planeEndZ = snapshot.planeEndZ;
    this.planeRouteSpec = {
      startX: snapshot.planeStartX,
      startZ: snapshot.planeStartZ,
      endX: snapshot.planeEndX,
      endZ: snapshot.planeEndZ,
      yaw: snapshot.planeYaw,
    };
    const netPlaneTr = evaluatePlaneTransform(this.planeRouteSpec, this.planeProgress);
    if (phaseChanged) {
      this.planeX = snapshot.planeX;
      this.planeY = snapshot.planeY;
      this.planeZ = snapshot.planeZ;
      this.planeRenderX = snapshot.planeX;
      this.planeRenderZ = snapshot.planeZ;
    } else if (this.matchPhase !== 'boarding' && this.matchPhase !== 'plane') {
      this.planeX = snapshot.planeX;
      this.planeY = snapshot.planeY;
      this.planeZ = snapshot.planeZ;
    }
    this.planeYaw = snapshot.planeYaw;
    this.planePitch = netPlaneTr.pitch;
    this.planeRoll = netPlaneTr.roll;
    this.planeApproachFactor = netPlaneTr.approachFactor;
    this.playersInPlane = snapshot.playersInPlane;
    if (snapshot.jumpLeaderIds && snapshot.jumpLeaderIds[this.localTeamId]) {
      this.jumpLeaderId = snapshot.jumpLeaderIds[this.localTeamId];
      if (this.jumpLeaderId === this.localPlayerId) {
        this.followingJumpLeader = false;
      }
    }

    this.zoneStage = snapshot.zoneStage;
    this.zoneX = snapshot.zoneX;
    this.zoneZ = snapshot.zoneZ;
    this.zoneRadius = snapshot.zoneRadius;
    this.nextZoneX = snapshot.nextZoneX;
    this.nextZoneZ = snapshot.nextZoneZ;
    this.nextZoneRadius = snapshot.nextZoneRadius;
    if (snapshot.redZone) {
      this.redZone = snapshot.redZone;
    }
    if (snapshot.airdrops) {
      this.syncAirDropsFromServer(snapshot.airdrops);
    }
    if (snapshot.weather) {
      const w = snapshot.weather;
      const wk = `${w.condition}|${w.isNight}|${w.temperatureC}|${w.district}|${w.istHour}|${w.istMinute}`;
      if (
        wk !== this.lastWeatherKey ||
        this.liveWeather.district !== w.district ||
        this.liveWeather.condition !== w.condition
      ) {
        this.lastWeatherKey = wk;
        this.setWeather(w);
      }
    }
    this.matchElapsedSec = snapshot.elapsedSec;
    this.aliveCount = snapshot.aliveCount;
    this.totalCount = snapshot.totalCount;
    this.remoteActors = snapshot.actors;
    this.syncWaitingForParty = Boolean(snapshot.syncWaitingForParty);
    if (typeof snapshot.recallWindowOpen === 'boolean') {
      this.recallWindowOpen = snapshot.recallWindowOpen;
    }
    if (Array.isArray(snapshot.recallTowers) && snapshot.recallTowers.length > 0) {
      this.recallTowers = snapshot.recallTowers;
    }
    if (Array.isArray(snapshot.deadTeammates)) {
      this.deadRecallableTeammatesCount = snapshot.deadTeammates.filter(
        (d) => d.teamId === this.localTeamId && d.recallable
      ).length;
    } else {
      this.deadRecallableTeammatesCount = 0;
    }

    snapshot.vehicles?.forEach((v) => this.upsertVehicle(v));
    if (snapshot.doors && snapshot.doors.length > 0) {
      for (let di = 0; di < snapshot.doors.length; di++) {
        const ds = snapshot.doors[di];
        this.syncDoorFromServer(ds.id, ds.open);
      }
    }

    const isTdmMode = this.modeVariant.startsWith('tdm_');
    const me = snapshot.actors.find((a) => a.id === this.localPlayerId);
    const aliveTeammates = snapshot.actors.filter(
      (a) => a.alive && a.teamId === this.localTeamId && a.id !== this.localPlayerId
    );
    if (!me && snapshot.phase !== 'ended') {
      if (isTdmMode) {
        if (this.alive) {
          this.hp = 0;
          this.alive = false;
          this.knocked = false;
          this.tdmRespawnSec = 3.0;
        }
      } else if (aliveTeammates.length > 0) {
        // Duo/Squad: spectate living teammates instead of ending match immediately!
        this.hp = 0;
        this.alive = false;
        this.knocked = false;
        this.localEliminated = true;
        this.spectating = true;
        this.localRig.setDeadState?.(true);
        if (!this.spectateTargetId || !aliveTeammates.some((t) => t.id === this.spectateTargetId)) {
          this.spectateTargetId = aliveTeammates[0].id;
        }
      } else if (this.alive || this.spectating) {
        this.hp = 0;
        this.alive = false;
        this.spectating = false;
        this.spectateTargetId = null;
        this.mode = 'ended';
        this.callbacks.onMatchEnd(
          this.buildMatchEndResult(
            false,
            Math.max(2, snapshot.aliveCount + 1),
            snapshot.winnerName ?? 'Himachal Survivor',
            false,
            snapshot
          )
        );
        return;
      }
    }
    if (prevPhase !== 'boarding' && snapshot.matchPhase === 'boarding') {
      const runwayY = Math.max(AIRSTRIP_ELEVATION, this.walkSurfaceHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
      this.phaseTimerSec = snapshot.phaseCountdownSec ?? BOARDING_SEC;
      this.lastBoardingAudioStage = 'boarding';
      this.cargoPlaneGroup.visible = true;
      this.cargoPlaneGroup.position.set(AIRSTRIP_CENTER_X, runwayY + 2.05, AIRSTRIP_PLANE_Z);
      this.cargoPlaneGroup.rotation.set(0, 0, 0);
      this.setCargoPlaneRampOpen?.(true);
      if (this.boardingStairRig) {
        this.boardingStairRig.visible = true;
        this.boardingStairRig.position.set(AIRSTRIP_CENTER_X, runwayY, AIRSTRIP_PLANE_Z - 8.1);
      }
      this.px = AIRSTRIP_CENTER_X;
      this.pz = AIRSTRIP_PLANE_Z - 13.2;
      this.py = this.walkSurfaceHeightAt(this.px, this.pz);
      this.visualPy = this.py;
      this.yaw = Math.PI;
      gameAudio.playPilotAnnouncement('boarding');
    }
    if (prevPhase !== 'plane' && snapshot.matchPhase === 'plane') {
      this.planeRenderX = netPlaneTr.x;
      this.planeRenderZ = netPlaneTr.z;
      this.planeY = netPlaneTr.y;
      this.cargoPlaneGroup.position.set(this.planeRenderX, this.planeY, this.planeRenderZ);
      this.cargoPlaneGroup.rotation.set(netPlaneTr.pitch, netPlaneTr.yaw, netPlaneTr.roll);
      if (this.boardingStairRig) this.boardingStairRig.visible = false;
      this.setCargoPlaneRampOpen?.(false);
      if (this.lastBoardingAudioStage !== 'jump_zone') {
        this.lastBoardingAudioStage = 'jump_zone';
        gameAudio.playPilotAnnouncement('jump_zone', getDistrictAt(snapshot.planeX, snapshot.planeZ));
      }
    }
    if (me) {
      if (!this.alive && me.alive) {
        this.alive = true;
        this.localEliminated = false;
        this.spectating = false;
        this.spectateTargetId = null;
        this.hp = me.hp;
        this.knocked = false;
        this.px = me.x;
        this.py = me.y;
        this.visualPy = me.y;
        this.pz = me.z;
        this.tdmRespawnSec = 0;
        this.parachuting = Boolean(me.parachuting);
        this.localDeathProgress = 0;
        this.localRig.setDeadState?.(false);
        this.localRig.setKnockState(false);
        if (isTdmMode) {
          this.mags = this.buildFullMagMap();
          this.reserveAmmo = 400;
        }
      }
      const recentLocalHeal = performance.now() - this.lastLocalHealMs < 650;
      this.hp = me.knocked
        ? me.hp
        : recentLocalHeal
        ? Math.max(this.hp, me.hp)
        : Math.min(this.hp, me.hp);
      this.knocked = me.knocked;
      this.bleedHp = me.bleedHp;
      this.localRig.setKnockState(this.knocked);
      this.kills = me.kills;
      if (typeof me.damageDealt === 'number') {
        this.localDamageDealt = Math.max(this.localDamageDealt, me.damageDealt);
      }

      if (snapshot.matchPhase === 'warmup') {
        this.localJumpedFromPlane = false;
        if (prevPhase !== 'warmup') {
          this.resetMovementInputs(true);
        }
      }
      if (prevPhase !== 'plane' && snapshot.matchPhase === 'plane' && !this.localJumpedFromPlane && me.inPlane) {
        this.inPlane = true;
        this.planeEnteredAtSec = this.elapsedSec;
        this.planeRenderX = netPlaneTr.x;
        this.planeRenderZ = netPlaneTr.z;
        this.heldKeys.delete('Space');
        this.freefalling = false;
        this.parachuting = false;
        this.activeVehicleId = null;
        this.localRig.root.visible = false;
        this.localRig.setParachuteOpen(false);
        this.localRig.setSkydivingState(false, false);
        this.localRig.setSkydivingMotion?.(0, 0, 0);
        this.posture = 'stand';
        this.localRig.setPosture('stand');
      }
      const serverPastLock = snapshot.planeProgress * PLANE_DURATION_SEC >= PLANE_JUMP_LOCK_SEC;
      const shouldAutoEject =
        snapshot.planeProgress >= 0.99 ||
        (this.elapsedSec - this.planeEnteredAtSec > 2.5 && serverPastLock);
      if (this.inPlane && !me.inPlane && snapshot.matchPhase === 'plane' && shouldAutoEject) {
        // Auto-ejected at 1400m end of route
        this.inPlane = false;
        this.localJumpedFromPlane = true;
        this.freefalling = false;
        this.parachuting = true;
        this.chuteOpenSec = 0;
        this.vy = -8;
        this.horizVx = Math.sin(this.planeYaw) * 10;
        this.horizVz = Math.cos(this.planeYaw) * 10;
        this.px = THREE.MathUtils.clamp(this.planeX, -255, 255);
        this.py = this.planeY - 4;
        this.visualPy = this.py;
        this.pz = THREE.MathUtils.clamp(this.planeZ, -255, 255);
        this.localRig.root.visible = true;
        this.localRig.setParachuteOpen(true);
        this.localRig.setSkydivingState(false, true);
        gameAudio.playParachuteDeploy();
      }
    }

    if (snapshot.phase === 'ended' && this.mode === 'playing') {
      const winner = snapshot.actors.find((a) => a.id === snapshot.winnerId);
      const inWinningTeam = Boolean(
        snapshot.winningTeam?.some((m) => m.id === this.localPlayerId)
      );
      const teamWon = isTdmMode
        ? (this.localTeamId === 'team_player' ? this.tdmBlueScore >= this.tdmRedScore : this.tdmRedScore > this.tdmBlueScore)
        : winner
        ? winner.teamId === this.localTeamId
        : inWinningTeam || (Boolean(me) && snapshot.aliveCount <= 1);
      if (!me) {
        this.hp = 0;
        this.alive = false;
      }
      this.mode = 'ended';
      const res = this.buildMatchEndResult(
        teamWon,
        teamWon ? 1 : isTdmMode ? 2 : Math.max(2, snapshot.aliveCount + (me ? 0 : 1)),
        snapshot.winnerName ?? this.localName,
        isTdmMode,
        snapshot
      );
      if (teamWon) {
        try {
          this.showVictoryPodium(res.winningTeam ?? []);
        } catch (err) {
          console.error('Victory podium skipped:', err);
        }
      }
      this.callbacks.onMatchEnd(res);
    }
  }

  public applyServerDamage(
    hp: number,
    armor: number,
    knocked = false,
    bleedHp = 100,
    fromId?: string
  ): void {
    this.lastLocalHealMs = 0;
    this.hp = hp;
    this.armor = armor;
    this.knocked = knocked;
    this.bleedHp = bleedHp;
    this.damageFlashSec = 0.9;
    this.spawnBloodSplatter(this.px, this.py + 1.15, this.pz, 12);
    if (hp <= 0 && !knocked) {
      this.spawnGroundBloodPool(this.px, this.pz);
      gameAudio.playPlayerDeathScream();
    } else {
      gameAudio.playPlayerHitGrunt();
    }
    if (fromId) {
      const attacker = this.remoteActors.find((a) => a.id === fromId);
      if (attacker) {
        this.damageIndicatorAngleRad = this.computeRelativeAngle(attacker.x, attacker.z);
      }
    }
    if (knocked) {
      this.scoped = false;
      this.activeVehicleId = null;
      this.localRig.root.visible = true;
    }
    this.localRig.setKnockState(knocked);
    this.cameraShake = Math.max(this.cameraShake, 0.35);
  }

  public triggerOnlineKillEffect(victim: string, weapon: string, victimId?: string, headshot?: boolean): void {
    this.lastKillEvent = {
      id: `ke_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      victim,
      weapon,
      headshot: headshot ?? this.hitmarkerState === 'head',
      knocked: false,
      timestamp: Date.now(),
    };
    gameAudio.playKillConfirm();
    gameAudio.playEnemyDeathCry();
    if (victimId) {
      const target = this.remoteActors.find((a) => a.id === victimId);
      if (target) {
        this.spawnKillShockwave(target.x, target.y + 1.1, target.z);
        this.spawnBloodSplatter(target.x, target.y + 1.0, target.z, 16);
        this.spawnGroundBloodPool(target.x, target.z);
      }
    }
  }

  public triggerOnlineKnockEffect(victim: string, weapon: string, headshot?: boolean): void {
    this.lastKillEvent = {
      id: `ke_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      victim,
      weapon,
      headshot: Boolean(headshot),
      knocked: true,
      timestamp: Date.now(),
    };
    gameAudio.playHitmarker(Boolean(headshot));
  }

  private disposeGroupResources(obj: THREE.Object3D): void {
    this.scene.remove(obj);
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      } else if (child instanceof THREE.Sprite) {
        child.material.dispose();
      }
    });
  }

  private spawnDustPuff(
    x: number,
    y: number,
    z: number,
    baseScale: number,
    life: number,
    maxOpacity: number,
    tint: number,
    vx = 0,
    vy = 0.8,
    vz = 0
  ): void {
    const MAX_DUST_POOL = 48;
    let slot: DustPuff | undefined = this.dustPuffs.find((d) => !d.active);
    if (!slot && this.dustPuffs.length < MAX_DUST_POOL) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.vfxSmoke,
        color: tint,
        transparent: true,
        opacity: maxOpacity * 0.4,
        depthWrite: false,
        rotation: Math.random() * Math.PI * 2,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      slot = {
        sprite,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        baseScale: 1,
        maxOpacity: 0.4,
        active: false,
      };
      this.dustPuffs.push(slot);
    }
    if (!slot) {
      slot = this.dustPuffs[this.dustPoolCursor % this.dustPuffs.length];
      this.dustPoolCursor = (this.dustPoolCursor + 1) % this.dustPuffs.length;
    }
    const mat = slot.sprite.material as THREE.SpriteMaterial;
    mat.blending = THREE.NormalBlending;
    mat.color.setHex(tint);
    mat.opacity = maxOpacity * 0.4;
    mat.rotation = Math.random() * Math.PI * 2;
    slot.sprite.position.set(x, y, z);
    slot.sprite.scale.set(baseScale * 0.45, baseScale * 0.45, 1);
    slot.sprite.visible = true;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = life;
    slot.maxLife = life;
    slot.baseScale = baseScale;
    slot.maxOpacity = maxOpacity;
    slot.active = true;
  }

  private spawnExplosionEffect(
    x: number,
    y: number,
    z: number,
    kind: 'frag' | 'artillery',
    maxLife: number
  ): void {
    const group = new THREE.Group();
    group.position.set(x, y + 0.12, z);

    const coreMat = new THREE.SpriteMaterial({
      map: this.textures.vfxGlow,
      color: kind === 'artillery' ? 0xff7b29 : 0xffb347,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Sprite(coreMat);
    core.position.y = 0.85;
    core.scale.set(kind === 'artillery' ? 4.2 : 2.8, kind === 'artillery' ? 4.2 : 2.8, 1);

    const ringGeo = new THREE.RingGeometry(0.45, 0.95, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: kind === 'artillery' ? 0xfbbf24 : 0xfd9e49,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockwave = new THREE.Mesh(ringGeo, ringMat);
    shockwave.rotation.x = -Math.PI / 2;
    shockwave.position.y = 0.12;

    group.add(core, shockwave);
    this.scene.add(group);
    this.activeEffects.push({ group, core, shockwave, life: maxLife, maxLife, kind });

    const smokeCount = kind === 'artillery' ? 6 : 5;
    for (let i = 0; i < smokeCount; i++) {
      const ang = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.6;
      const spd = kind === 'artillery' ? 3.2 : 2.2;
      this.spawnDustPuff(
        x + Math.cos(ang) * 0.7,
        y + 0.55 + Math.random() * 0.5,
        z + Math.sin(ang) * 0.7,
        kind === 'artillery' ? 4.8 + Math.random() * 2.2 : 3.2 + Math.random() * 1.4,
        kind === 'artillery' ? 2.4 : 1.7,
        0.58,
        i % 2 === 0 ? 0x475569 : 0x78716c,
        Math.cos(ang) * spd,
        2.1 + Math.random() * 1.5,
        Math.sin(ang) * spd
      );
    }
  }

  public spawnArtilleryVisual(x: number, y: number, z: number): void {
    const dist = Math.hypot(x - this.px, z - this.pz);
    if (dist < 140) {
      gameAudio.playArtilleryShell(Math.max(0.15, 1 - dist / 140));
    }
    if (dist < 36) {
      this.cameraShake = Math.max(this.cameraShake, (1 - dist / 36) * 0.65);
    }
    this.spawnSparks(x, y + 0.6, z, 16);
    this.spawnExplosionEffect(x, y, z, 'artillery', 0.65);
  }

  public applyServerRevive(hp: number): void {
    this.knocked = false;
    this.hp = hp;
    this.bleedHp = 100;
    this.localRig.setKnockState(false);
    gameAudio.playRevive();
  }

  public applyServerEliminated(payload: {
    canBeRecalled?: boolean;
    aliveTeammates?: Array<{ id: string; name: string }>;
  }): void {
    this.hp = 0;
    this.alive = false;
    this.knocked = false;
    this.localEliminated = true;
    this.spectating = true;
    this.canBeRecalled = Boolean(payload.canBeRecalled);
    this.localRig.setDeadState?.(true);
    if (payload.aliveTeammates && payload.aliveTeammates.length > 0) {
      this.spectateTargetId = payload.aliveTeammates[0].id;
    }
    this.emitHudNow();
  }

  public applyServerRecalled(x: number, y: number, z: number, byName: string, towerName?: string): void {
    this.alive = true;
    this.knocked = false;
    this.localEliminated = false;
    this.spectating = false;
    this.spectateTargetId = null;
    this.canBeRecalled = false;
    this.hp = 100;
    this.armor = 0;
    this.vestLevel = 0;
    this.helmetLevel = 0;
    this.helmetHp = 0;
    this.bleedHp = 100;
    this.inPlane = false;
    this.freefalling = false;
    this.parachuting = true;
    this.px = x;
    this.py = y;
    this.visualPy = y;
    this.pz = z;
    this.vy = -5.5;
    this.localDeathProgress = 0;
    this.localRig.setDeadState?.(false);
    this.localRig.setKnockState(false);
    this.recalledNotice = `Recalled by ${byName}${towerName ? ` at ${towerName}` : ''}!`;
    this.recalledNoticeTimerSec = 4.5;
    gameAudio.playRevive();
    this.emitHudNow();
  }

  public cycleSpectateTarget(dir: -1 | 1): void {
    const aliveMates = this.getAliveSpectateTargets();
    if (aliveMates.length === 0) return;
    const idx = Math.max(0, aliveMates.findIndex((m) => m.id === this.spectateTargetId));
    const nextIdx = (idx + dir + aliveMates.length) % aliveMates.length;
    this.spectateTargetId = aliveMates[nextIdx].id;
    this.emitHudNow();
  }

  public triggerRecallTower(): void {
    if (!this.alive || this.knocked || this.inPlane || this.freefalling || this.parachuting) return;
    const tower = this.findNearestReadyRecallTower();
    if (!tower || !this.recallWindowOpen || this.deadRecallableTeammatesCount <= 0) return;
    this.callbacks.sendWsMessage?.({ type: 'recall:activate', towerId: tower.id });
    gameAudio.playRevive();
  }

  public isEliminated(): boolean {
    return this.localEliminated;
  }

  public isSpectating(): boolean {
    return this.spectating;
  }

  private getAliveSpectateTargets(): RemoteActorState[] {
    return this.remoteActors.filter(
      (a) => a.alive && a.teamId === this.localTeamId && a.id !== this.localPlayerId
    );
  }

  private findNearestReadyRecallTower(): RecallTowerState | null {
    if (!this.recallWindowOpen || this.modeVariant.startsWith('tdm_') || this.modeVariant === 'training') {
      return null;
    }
    let best: RecallTowerState | null = null;
    let bestDist = 10.5;
    for (const t of this.recallTowers) {
      if (!t.ready) continue;
      const d = Math.hypot(t.x - this.px, t.z - this.pz);
      if (d <= bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  private buildRecallTowers(): void {
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.65,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.72,
    });
    for (const t of RECALL_TOWERS) {
      const group = new THREE.Group();
      const gy = this.walkSurfaceHeightAt(t.x, t.z);
      group.position.set(t.x, gy, t.z);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 0.55, 8), baseMat);
      base.position.y = 0.27;
      base.receiveShadow = true;
      group.add(base);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 7.6, 8), pillarMat);
      mast.position.y = 4.0;
      mast.castShadow = true;
      group.add(mast);

      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.4,
        roughness: 0.22,
        metalness: 0.35,
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mat);
      core.position.y = 8.9;
      group.add(core);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.14, 10, 28), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.72;
      group.add(ring);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.35, 42, 16, 1, true), beamMat);
      beam.position.y = 22;
      group.add(beam);

      this.scene.add(group);
      this.recallTowerRigs.set(t.id, { group, core, ring, beam, mat, beamMat });
    }
  }

  public registerGunfirePing(id: string, x: number, z: number, playAudio = false): void {
    const existing = this.gunfirePings.find((g) => g.id === id);
    if (existing) {
      existing.x = x;
      existing.z = z;
      existing.expiresAt = this.elapsedSec + 1.45;
    } else {
      this.gunfirePings.push({ id, x, z, expiresAt: this.elapsedSec + 1.45 });
      if (this.gunfirePings.length > 16) {
        this.gunfirePings.shift();
      }
    }
    if (playAudio && this.mode === 'playing') {
      const dist = Math.hypot(x - this.px, z - this.pz);
      if (dist > 1.2 && dist < 75) {
        gameAudio.playGunshot('akm47');
      }
    }
  }

  public spawnTracer(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxLen = 65
  ): void {
    const slot = this.tracers.find((t) => !t.active);
    if (!slot) return;
    const len = Math.max(0.6, Math.min(maxLen, this.raycastWorldObstacle(ox, oy, oz, dx, dy, dz, maxLen)));
    _v3.set(dx, dy, dz).normalize();
    slot.mesh.position.set(ox + _v3.x * len * 0.5, oy + _v3.y * len * 0.5, oz + _v3.z * len * 0.5);
    slot.mesh.quaternion.setFromUnitVectors(_upVec, _v3);
    slot.mesh.scale.set(1, len, 1);
    slot.mesh.visible = true;
    slot.life = 0.085;
    slot.maxLife = 0.085;
    slot.active = true;
  }

  private spawnSparks(x: number, y: number, z: number, count = 6): void {
    let spawned = 0;
    for (const sp of this.sparks) {
      if (sp.active) continue;
      sp.active = true;
      sp.maxLife = 0.28 + Math.random() * 0.14;
      sp.life = sp.maxLife;
      const sc = 0.18 + Math.random() * 0.18;
      sp.sprite.scale.set(sc, sc, 1);
      (sp.sprite.material as THREE.SpriteMaterial).opacity = 0.95;
      sp.sprite.visible = true;
      sp.sprite.position.set(x, y, z);
      sp.vel.set((Math.random() - 0.5) * 10, 2.2 + Math.random() * 6.5, (Math.random() - 0.5) * 10);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnShellCasing(x: number, y: number, z: number, yaw: number): void {
    const slot = this.shellCasings.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0.85;
    slot.floorY = this.walkSurfaceHeightAt(x, z) + 0.025;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    slot.mesh.position.set(x + rightX * 0.14, y, z + rightZ * 0.14);
    slot.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    slot.mesh.visible = true;
    const ejectSpd = 2.1 + Math.random() * 1.1;
    slot.vx = rightX * ejectSpd + (Math.random() - 0.5) * 0.55;
    slot.vz = rightZ * ejectSpd + (Math.random() - 0.5) * 0.55;
    slot.vy = 2.2 + Math.random() * 1.1;
    slot.rx = (Math.random() - 0.5) * 26;
    slot.rz = (Math.random() - 0.5) * 26;
  }

  private spawnBloodSplatter(x: number, y: number, z: number, count = 10): void {
    let spawned = 0;
    for (const sp of this.bloodSparks) {
      if (sp.active) continue;
      sp.active = true;
      sp.life = 0.48;
      sp.mesh.visible = true;
      sp.mesh.position.set(x, y, z);
      sp.vel.set((Math.random() - 0.5) * 7.5, 1.5 + Math.random() * 5, (Math.random() - 0.5) * 7.5);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnGroundBloodPool(x: number, z: number): void {
    const y = this.walkSurfaceHeightAt(x, z) + 0.04;
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7f1d1d,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.68, 12), mat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, y, z);
    this.scene.add(pool);
    this.bloodPools.push(pool);
    if (this.bloodPools.length > 40) {
      const oldest = this.bloodPools.shift();
      if (oldest) {
        this.scene.remove(oldest);
        oldest.geometry.dispose();
        (oldest.material as THREE.Material).dispose();
      }
    }
  }

  private spawnOfflineDeathBox(bot: RemoteActorState): void {
    if (bot.inPlane) return;
    this.addLootMesh({
      id: `off_dbox_${Date.now()}_${bot.id}`,
      kind: 'death_box',
      x: bot.x,
      y: this.walkSurfaceHeightAt(bot.x, bot.z),
      z: bot.z,
      claimed: false,
      deathLoot: {
        victimName: bot.name,
        weapon: bot.weapon,
        ammo: 45,
        medkits: 1,
        armorBoost: 30,
        bagLevel: 2,
      },
    });
  }

  private spawnKillShockwave(x: number, y: number, z: number): void {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.vfxGlow,
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    core.scale.set(1.6, 1.6, 1);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    group.add(core, ring);
    this.scene.add(group);
    this.killWaves.push({ group, core, ring, life: 0.55, maxLife: 0.55 });
  }

  private spawnEmoteVfx(accentHex: string, x: number, y: number, z: number, emoteId?: EmoteId): void {
    const rawHex = Number.parseInt(accentHex.replace('#', ''), 16) || 0x38bdf8;
    const colHex = emoteId === 'fire_attitude' ? 0xfbbf24 : rawHex;
    const group = new THREE.Group();
    group.position.set(x, y + 0.04, z);
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.vfxGlow,
        color: colHex,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    // Elevate chest-level emote flourish well above shoes so feet never look like they are on fire
    core.position.y = 1.38;
    core.scale.set(0.65, 0.65, 1);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.69, 28),
      new THREE.MeshBasicMaterial({
        color: colHex,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    group.add(core, ring);
    this.scene.add(group);
    this.killWaves.push({ group, core, ring, life: 0.55, maxLife: 0.55 });

    const burstCount = emoteId === 'fire_attitude' || emoteId === 'disco_groove' ? 6 : 4;
    for (let i = 0; i < burstCount; i++) {
      const ang = (i / burstCount) * Math.PI * 2;
      const puffTint =
        emoteId === 'fire_attitude'
          ? 0xfde047
          : emoteId === 'disco_groove'
          ? i % 2 === 0
            ? 0xec4899
            : 0x38bdf8
          : colHex;
      this.spawnDustPuff(
        x + Math.cos(ang) * 0.52,
        y + 1.28 + (i % 2) * 0.24,
        z + Math.sin(ang) * 0.52,
        0.26,
        0.44,
        0.34,
        puffTint,
        Math.cos(ang) * 0.45,
        0.85 + Math.random() * 0.4,
        Math.sin(ang) * 0.45
      );
    }
  }

  private computeRelativeAngle(tx: number, tz: number): number {
    const dx = tx - this.px;
    const dz = tz - this.pz;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const forwardDot = dx * -sinY + dz * -cosY;
    const rightDot = dx * cosY + dz * -sinY;
    return Math.atan2(rightDot, forwardDot);
  }

  // Mobile & UI Controls
  private getScopeSensMultiplier(map: ScopeSensitivityMap): number {
    if (!this.scoped) {
      return this.perspective === 'fpp' ? map.fppNoScope / 100 : map.tppNoScope / 100;
    }
    if (this.cantedActive) return map.redDot / 100;
    switch (this.activeScope) {
      case '2x':
        return map.x2 / 100;
      case '3x':
        return map.x3 / 100;
      case '4x':
        return map.x4 / 100;
      case '6x':
        return map.x6 / 100;
      case '8x':
        return map.x8 / 100;
      default:
        return map.redDot / 100;
    }
  }

  public setMobileMove(x: number, z: number): void {
    const nx = Math.abs(x) < 0.05 ? 0 : THREE.MathUtils.clamp(x, -1, 1);
    const nz = Math.abs(z) < 0.05 ? 0 : THREE.MathUtils.clamp(z, -1, 1);
    if (this.autoSprinting && (nz > 0.12 || Math.hypot(nx, nz) > 0.22)) {
      this.autoSprinting = false;
    }
    this.mobileMoveX = nx;
    this.mobileMoveZ = nz;
  }

  public addMobileAim(dx: number, dy: number): void {
    const isFiring = this.mouseDownLeft || this.mobileFiring;
    if (this.scoped && !this.settings.basic.cameraRotWhileAds && !isFiring) {
      return;
    }
    const map = isFiring ? this.settings.sensitivity.ads : this.settings.sensitivity.camera;
    const scopeMult = this.getScopeSensMultiplier(map);
    const accel =
      this.settings.advanced.horizontalSwipeAccel && Math.abs(dx) > 12
        ? 1 + Math.min(0.45, (Math.abs(dx) - 12) * 0.015)
        : 1;
    const baseSens = this.scoped ? 0.0028 * this.settings.scopeSensitivity : 0.0052 * this.settings.lookSensitivity;
    this.yaw -= dx * baseSens * scopeMult * accel;
    const minPitch = this.freefalling ? -1.18 : -0.78;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * baseSens * scopeMult, minPitch, 0.58);
  }

  public setMobileFiring(firing: boolean): void {
    const spec = WEAPON_SPECS[this.weapon];
    const releaseMode =
      (isSniperCategory(spec.category) && this.settings.basic.boltActionMode === 'release') ||
      (isShotgunCategory(spec.category) && this.settings.basic.shotgunMode === 'release');
    if (releaseMode) {
      if (firing) {
        this.pendingReleaseFire = true;
      } else if (this.pendingReleaseFire) {
        this.pendingReleaseFire = false;
        this.fireWeapon();
      }
      return;
    }
    this.mobileFiring = firing;
    if (!firing) {
      this.triggerReleasedSinceShot = true;
    }
  }

  public getWeaponFireModes(weaponId: WeaponId): FireMode[] {
    const spec = WEAPON_SPECS[weaponId];
    if (!spec) return ['auto'];
    if (
      isSniperCategory(spec.category) ||
      isShotgunCategory(spec.category) ||
      spec.category === 'DMR' ||
      spec.category === 'Pistol' ||
      spec.category === 'Melee'
    ) {
      return ['single'];
    }
    if (spec.category === 'LMG') {
      return ['auto', 'single'];
    }
    if (spec.fireMode === 'burst') {
      return ['burst', 'single', 'auto'];
    }
    return ['auto', 'burst', 'single'];
  }

  public getActiveFireMode(weaponId: WeaponId = this.weapon): FireMode {
    const modes = this.getWeaponFireModes(weaponId);
    const saved = this.weaponFireModes.get(weaponId);
    if (saved && modes.includes(saved)) return saved;
    const def = WEAPON_SPECS[weaponId]?.fireMode;
    if (def === 'burst' && modes.includes('burst')) return 'burst';
    if ((def === 'single' || def === 'bolt') && modes.includes('single')) return 'single';
    return modes[0];
  }

  public cycleFireMode(): void {
    const armed = this.getArmedWeapon();
    if (!armed || armed === 'knife') return;
    const modes = this.getWeaponFireModes(armed);
    if (modes.length <= 1) return;
    const current = this.getActiveFireMode(armed);
    const next = modes[(modes.indexOf(current) + 1) % modes.length];
    this.weaponFireModes.set(armed, next);
    this.burstShotsRemaining = 0;
    gameAudio.playUiClick();
    this.emitHudNow();
  }

  public setPerspective(next: 'tpp' | 'fpp'): void {
    this.perspective = next;
    this.localRig.root.visible = !this.inPlane && !this.activeVehicleId && next === 'tpp';
    gameAudio.playUiClick();
  }

  public togglePerspective(): void {
    this.setPerspective(this.perspective === 'tpp' ? 'fpp' : 'tpp');
  }

  public setActiveScope(scope: ScopeMagnification): void {
    this.activeScope = scope;
    this.cantedActive = false;
    gameAudio.playUiClick();
  }

  public toggleCanted(): void {
    this.cantedActive = !this.cantedActive;
    if (this.settings.basic.cantedSightMode === 'use' && this.cantedActive) {
      this.scoped = true;
    }
    gameAudio.playUiClick();
  }

  public triggerSlide(): void {
    if (
      this.mode !== 'playing' ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.activeVehicleId ||
      this.knocked
    ) {
      return;
    }
    const arenaOk = this.modeVariant.startsWith('tdm_') || this.modeVariant === 'training' || this.settings.basic.slideArena;
    if (!arenaOk) return;
    if (this.slideTimerSec <= 0) {
      this.slideTimerSec = 0.65;
      this.posture = 'crouch';
      this.localRig.setPosture('crouch');
      gameAudio.playUiClick();
    }
  }

  public toggleAutoSprint(): void {
    if (
      this.mode !== 'playing' ||
      !this.alive ||
      this.inPlane ||
      this.matchPhase === 'boarding' ||
      this.knocked
    ) {
      this.autoSprinting = false;
      return;
    }
    this.autoSprinting = !this.autoSprinting;
    gameAudio.playUiClick();
  }

  public placeMarker(kind: TacticalMarker['kind'] = 'enemy'): void {
    if (this.mode !== 'playing') return;
    this.camera.getWorldDirection(_rayDir);
    const mx = THREE.MathUtils.clamp(this.px + _rayDir.x * 28, -250, 250);
    const mz = THREE.MathUtils.clamp(this.pz + _rayDir.z * 28, -250, 250);
    const labelMap: Record<TacticalMarker['kind'], string> = {
      enemy: 'Enemies Ahead!',
      loot: 'Supplies Here',
      defend: 'Defend Position',
      move: 'Move Here',
    };
    const next: TacticalMarker = {
      id: `mk_${Date.now()}`,
      kind,
      label: labelMap[kind],
      x: mx,
      z: mz,
      createdAt: Date.now(),
    };
    this.markers = [next, ...this.markers].slice(0, 4);
    gameAudio.playMarkPing();
    this.triggerHaptic(22, 'ui');
  }

  public triggerHorn(): void {
    if (!this.activeVehicleId) return;
    gameAudio.playHorn();
    this.triggerHaptic(30, 'vehicle');
  }

  public setVehicleBoost(active: boolean): void {
    this.boostHeld = active;
  }

  public setPeekInput(dir: -1 | 1, active: boolean): void {
    if (
      !this.settings.peekEnabled ||
      this.mode !== 'playing' ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.knocked ||
      this.activeVehicleId ||
      this.isSwimming
    ) {
      return;
    }
    const moveFwd =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const moveStrafe =
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);
    const isMovingNow =
      Math.hypot(moveFwd, moveStrafe) > 0.08 ||
      Math.hypot(this.mobileMoveX, this.mobileMoveZ) > 0.08 ||
      this.autoSprinting ||
      this.slideTimerSec > 0;
    if (isMovingNow) {
      if (active) {
        this.targetPeekLean = 0;
      }
      return;
    }
    const mode = this.settings.basic?.peekMode ?? (this.settings.peekMode === 'hold' ? 'hold' : 'tap');
    if (mode === 'tap') {
      if (active) {
        this.targetPeekLean = this.targetPeekLean === dir ? 0 : dir;
      }
    } else {
      this.targetPeekLean = active ? dir : this.targetPeekLean === dir ? 0 : this.targetPeekLean;
    }
    if (this.settings.basic?.peekOpenScope) {
      this.scoped = this.targetPeekLean !== 0;
    }
  }

  public toggleScope(force?: boolean): void {
    if (
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.activeVehicleId ||
      this.knocked ||
      this.mode !== 'playing'
    ) {
      return;
    }
    this.scoped = typeof force === 'boolean' ? force : !this.scoped;
  }

  private getArmedWeapon(): WeaponId | null {
    if (this.activeSlot === 1) return this.weaponSlots.slot1;
    if (this.activeSlot === 2) return this.weaponSlots.slot2;
    if (this.activeSlot === 3) return this.weaponSlots.slot3;
    return null;
  }

  public selectWeaponSlot(slot: ActiveWeaponSlot): void {
    if (this.knocked) return;
    if (slot === 0) {
      this.activeSlot = 0;
      this.localRig.setUnarmed(true);
      this.reloadTimerMs = 0;
      this.scoped = false;
      this.syncGlbLoadout();
      this.syncOnlineStateNow();
      gameAudio.playUiClick();
      this.emitHudNow();
      return;
    }
    const slotWep = slot === 1 ? this.weaponSlots.slot1 : slot === 2 ? this.weaponSlots.slot2 : this.weaponSlots.slot3;
    if (!slotWep) {
      this.activeSlot = 0;
      this.localRig.setUnarmed(true);
      this.reloadTimerMs = 0;
      this.scoped = false;
      this.syncGlbLoadout();
      this.syncOnlineStateNow();
      this.emitHudNow();
      return;
    }
    this.activeSlot = slot;
    this.weapon = slotWep;
    this.burstShotsRemaining = 0;
    this.localRig.setUnarmed(false);
    this.localRig.setWeaponVisual(slotWep, this.attachments);
    this.reloadTimerMs = 0;
    this.scoped = false;
    gsap.fromTo(
      this.weaponSpringState,
      { drawDrop: -0.14, drawTilt: -0.34 },
      { drawDrop: 0, drawTilt: 0, duration: 0.28, ease: 'back.out(1.7)', overwrite: 'auto' }
    );
    this.syncGlbLoadout();
    this.syncOnlineStateNow();
    gameAudio.playUiClick();
    this.emitHudNow();
  }

  public switchWeaponById(weaponId: WeaponId): void {
    if (this.knocked) return;
    const isSidearm = weaponId === 'p92' || weaponId === 'knife';
    if (isSidearm) {
      this.weaponSlots.slot3 = weaponId;
      this.selectWeaponSlot(3);
      return;
    }
    if (this.weaponSlots.slot1 === weaponId) {
      this.selectWeaponSlot(1);
    } else if (this.weaponSlots.slot2 === weaponId) {
      this.selectWeaponSlot(2);
    } else if (!this.weaponSlots.slot1) {
      this.weaponSlots.slot1 = weaponId;
      this.selectWeaponSlot(1);
    } else if (!this.weaponSlots.slot2) {
      this.weaponSlots.slot2 = weaponId;
      this.selectWeaponSlot(2);
    } else {
      const targetSlot: 1 | 2 = this.activeSlot === 2 ? 2 : 1;
      if (targetSlot === 1) this.weaponSlots.slot1 = weaponId;
      else this.weaponSlots.slot2 = weaponId;
      this.selectWeaponSlot(targetSlot);
    }
  }

  public switchWeapon(slotNum: number): void {
    if (slotNum === 0) {
      this.selectWeaponSlot(0);
      return;
    }
    if (slotNum === 1 || slotNum === 2 || slotNum === 3) {
      this.selectWeaponSlot(slotNum);
      return;
    }
    const found = ALL_WEAPON_IDS.find((w) => WEAPON_SPECS[w].slot === slotNum);
    if (found) this.switchWeaponById(found);
  }

  public skipWarmup(): void {
    // 45s warmup timer cannot be skipped; plane launches immediately on completion
  }

  public jumpFromPlane(force = false): void {
    if (this.mode !== 'playing' || this.matchPhase !== 'plane' || !this.inPlane) return;
    if (!force && this.planeProgress * PLANE_SEC < PLANE_JUMP_LOCK_SEC) return;
    this.inPlane = false;
    this.localJumpedFromPlane = true;
    this.lastPlaneJumpMs = performance.now();
    this.heldKeys.delete('Space');
    this.freefalling = true;
    this.parachuting = false;
    this.px = this.planeX;
    this.py = this.planeY - 3.5;
    this.visualPy = this.py;
    this.pz = this.planeZ;
    this.vy = -6.5;
    this.horizVx = Math.sin(this.planeYaw) * 18;
    this.horizVz = Math.cos(this.planeYaw) * 18;
    this.landingRollVx = 0;
    this.landingRollVz = 0;
    this.freefallDiveFactor = 0;
    this.skySteerBank = 0;
    this.chuteOpenSec = 0;
    this.skydivingSpeedKmh = 95;
    this.skydivingPitchMode = 'glide';
    this.posture = 'stand';
    this.localRig.setPosture('stand');
    this.localRig.root.visible = true;
    this.localRig.setParachuteOpen(false);
    this.localRig.setSkydivingState(true, false);
    this.localRig.setSkydivingMotion?.(0, 0, 0);
    if (!this.isOffline) {
      this.callbacks.sendWsMessage?.({ type: 'plane:jump' });
    }
    this.emitHudNow();
  }

  public setFollowJumpLeader(following: boolean): void {
    const isLeader = !this.jumpLeaderId || this.jumpLeaderId === this.localPlayerId;
    this.followingJumpLeader = !isLeader && following;
    if (!this.isOffline) {
      this.callbacks.sendWsMessage?.({
        type: 'team:set_follow',
        following: this.followingJumpLeader,
      });
    }
    this.emitHudNow();
  }

  public syncLeaderJump(x: number, y: number, z: number): void {
    if (this.mode !== 'playing' || this.matchPhase !== 'plane') return;
    if (this.inPlane) {
      this.jumpFromPlane(true);
    }
    this.px = THREE.MathUtils.clamp(x, -255, 255);
    this.py = Math.max(20, y);
    this.visualPy = this.py;
    this.pz = THREE.MathUtils.clamp(z, -255, 255);
    this.emitHudNow();
  }

  public setLobbySquadMembers(members: LobbyPartyMember[], localId: string): void {
    this.lobbyPartyMembersCache = members;
    this.lobbyLocalMemberId = localId;
    this.refreshLobbySquadRigs();
  }

  public triggerLobbyMemberEmote(userId: string, emoteId: EmoteId): void {
    const slot = this.lobbyPartySlots.find((s) => s.memberId === userId);
    if (!slot) return;
    const spec = EMOTE_CATALOG.find((e) => e.id === emoteId) ?? EMOTE_CATALOG[0];
    slot.activeEmote = spec.id;
    slot.emoteRemainSec = spec.durationSec;
    slot.emoteElapsedSec = 0;
    slot.rig.setEmote?.(spec.id, 0);
  }

  private refreshLobbySquadRigs(): void {
    if (!this.scene) return;
    const teammates = this.lobbyPartyMembersCache
      .filter((m) => m.id !== this.lobbyLocalMemberId)
      .slice(0, 3);
    const keepIds = new Set(teammates.map((m) => m.id));

    for (let i = this.lobbyPartySlots.length - 1; i >= 0; i--) {
      const slot = this.lobbyPartySlots[i];
      if (!keepIds.has(slot.memberId)) {
        this.scene.remove(slot.rig.root);
        slot.glbBot?.dispose();
        this.lobbyPartySlots.splice(i, 1);
      }
    }

    const showMates =
      this.mode === 'title' &&
      this.lobbyStage === 'lobby' &&
      !this.lobbyGarageRig?.root.visible;

    for (const mate of teammates) {
      const mateSkin = mate.equippedSkins?.outfit ?? mate.skinId ?? 'default';
      const mateWeapon = mate.preferredWeapon ?? 'm416lite';
      let slot = this.lobbyPartySlots.find((s) => s.memberId === mate.id);
      const needsRebuild =
        !slot ||
        slot.creatureId !== mate.creatureId ||
        slot.outfitSkin !== mateSkin;
      if (needsRebuild) {
        if (slot) {
          this.scene.remove(slot.rig.root);
          slot.glbBot?.dispose();
        }
        const mateArch = getCreatureGlbArchetype(mate.creatureId);
        const slotMatchesGlb = Boolean(slot?.glbBot);
        if (slot && !slotMatchesGlb && hasCachedSampleGltfTemplate()) {
          this.scene.remove(slot.rig.root);
          slot.glbBot?.dispose();
          slot = undefined;
        }
        const rig = createOperatorRig(mateSkin, mate.creatureId, this.textures, false);
        rig.setLobbyPose(true);
        rig.setWeaponVisual(mateWeapon);
        let glbBot: GlbBotAnimator | null = null;
        if (
          hasCachedSampleGltfTemplate() &&
          !shouldUseBuiltinRealisticRig(mate.creatureId, mate.equippedSkins?.xsuit)
        ) {
          glbBot = new GlbBotAnimator(
            false,
            mate.creatureId,
            mate.equippedSkins,
            this.textures
          );
          glbBot.setAppearance(
            mate.creatureId,
            mate.equippedSkins,
            mateWeapon,
            0,
            0,
            0
          );
          glbBot.root.visible = true;
          rig.root.add(glbBot.root);
          rig.setProceduralBodyVisible?.(false);
        } else {
          void preloadAllGlbTemplates(mateArch);
        }
        rig.root.visible = showMates;
        this.scene.add(rig.root);
        const nextSlot = {
          memberId: mate.id,
          creatureId: mate.creatureId,
          outfitSkin: mateSkin,
          weaponId: mateWeapon,
          rig,
          glbBot,
          activeEmote: null,
          emoteRemainSec: 0,
          emoteElapsedSec: 0,
        };
        const idx = slot ? this.lobbyPartySlots.indexOf(slot) : -1;
        if (idx >= 0) this.lobbyPartySlots[idx] = nextSlot;
        else this.lobbyPartySlots.push(nextSlot);
        slot = nextSlot;
      } else if (slot) {
        slot.rig.root.visible = showMates;
        if (slot.weaponId !== mateWeapon) {
          slot.weaponId = mateWeapon;
          slot.rig.setWeaponVisual(mateWeapon);
          slot.glbBot?.setAppearance(
            mate.creatureId,
            mate.equippedSkins,
            mateWeapon,
            0,
            0,
            0
          );
        }
      }
    }
  }

  public openParachute(): void {
    if (this.mode !== 'playing' || !this.freefalling || this.parachuting) return;
    if (performance.now() - this.lastPlaneJumpMs < 380) return;
    this.freefalling = false;
    this.parachuting = true;
    this.chuteOpenSec = 0;
    this.skydivingPitchMode = 'chute_glide';
    gameAudio.playParachuteDeploy();
    this.triggerHaptic(32, 'vehicle');
    this.localRig.setParachuteOpen(true);
    this.localRig.setSkydivingState(false, true);
    this.localRig.setSkydivingMotion?.(this.freefallDiveFactor, this.skySteerBank, 0);
    this.emitHudNow();
  }

  public setPosture(next: PlayerPosture): void {
    if (
      this.mode !== 'playing' ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.knocked ||
      this.activeVehicleId
    ) {
      return;
    }
    this.posture = next;
    this.localRig.setPosture(next);
  }

  public toggleCrouch(): void {
    this.setPosture(this.posture === 'crouch' ? 'stand' : 'crouch');
  }

  public toggleProne(): void {
    this.setPosture(this.posture === 'prone' ? 'stand' : 'prone');
  }

  public triggerJump(): void {
    if (this.mode !== 'playing' || this.activeVehicleId || this.knocked || this.vaultState) return;
    if (this.inPlane) {
      this.jumpFromPlane();
      return;
    }
    if (this.freefalling) {
      this.openParachute();
      return;
    }
    if (this.parachuting) return;
    if (this.posture !== 'stand') {
      this.posture = 'stand';
      this.localRig.setPosture('stand');
    }
    const dirX = -Math.sin(this.yaw);
    const dirZ = -Math.cos(this.yaw);
    let mvX = 0;
    let mvZ = 0;
    let hasMoveDir = false;
    {
      let mf =
        (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
        (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
      let ms =
        (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
        (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);
      if (Math.abs(this.mobileMoveX) > 0.08 || Math.abs(this.mobileMoveZ) > 0.08) {
        ms = this.mobileMoveX;
        mf = -this.mobileMoveZ;
      }
      const mLen = Math.hypot(mf, ms);
      if (mLen > 0.1) {
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        mvX = (-sinY * mf + cosY * ms) / mLen;
        mvZ = (-cosY * mf - sinY * ms) / mLen;
        hasMoveDir = true;
      }
    }
    let vaultTarget = findVaultableWindowAhead(this.colliders, this.px, this.py, this.pz, dirX, dirZ);
    if (!vaultTarget && hasMoveDir) {
      vaultTarget = findVaultableWindowAhead(this.colliders, this.px, this.py, this.pz, mvX, mvZ);
    }
    if (vaultTarget) {
      const endY = this.walkSurfaceHeightAt(vaultTarget.crossX, vaultTarget.crossZ, vaultTarget.crossY);
      // Clear the visual wooden sill trim (sillY + 0.055) cleanly while keeping crouched head under the upper header (sillY + 1.255)
      const sillCrossY = Math.max(vaultTarget.sillY + 0.15, Math.min(this.py + 0.35, vaultTarget.sillY + 0.24));
      const climbDelta = sillCrossY - this.py;
      const isHighDrop = vaultTarget.sillY - endY > 2.2;
      this.vaultState = {
        kind: 'window',
        startX: this.px,
        startY: this.py,
        startZ: this.pz,
        entryX: vaultTarget.entryX,
        entryZ: vaultTarget.entryZ,
        midExitX: vaultTarget.midExitX,
        midExitZ: vaultTarget.midExitZ,
        sillCrossY,
        endX: vaultTarget.crossX,
        endY,
        endZ: vaultTarget.crossZ,
        isHighDrop,
        t: 0,
        dur: climbDelta > 1.35 ? 0.54 : 0.46,
      };
      this.vy = 0;
      this.slideTimerSec = 0;
      this.syncOnlineStateNow();
      gameAudio.playUiClick();
      return;
    }
    let wallTarget = findClimbableWallAhead(this.colliders, this.px, this.py, this.pz, dirX, dirZ);
    if (!wallTarget && hasMoveDir) {
      wallTarget = findClimbableWallAhead(this.colliders, this.px, this.py, this.pz, mvX, mvZ);
    }
    if (wallTarget) {
      const climbH = wallTarget.wallTopY - this.py;
      this.vaultState = {
        kind: 'wall',
        startX: this.px,
        startY: this.py,
        startZ: this.pz,
        entryX: wallTarget.entryX,
        entryZ: wallTarget.entryZ,
        midExitX: wallTarget.standX,
        midExitZ: wallTarget.standZ,
        sillCrossY: wallTarget.wallTopY + 0.14,
        endX: wallTarget.standX,
        endY: wallTarget.standY,
        endZ: wallTarget.standZ,
        isHighDrop: false,
        t: 0,
        dur: climbH > 1.65 ? 0.50 : climbH > 1.15 ? 0.42 : 0.34,
      };
      this.vy = 0;
      this.groundVx = 0;
      this.groundVz = 0;
      this.slideTimerSec = 0;
      this.syncOnlineStateNow();
      gameAudio.playUiClick();
      return;
    }
    const floor = this.walkSurfaceHeightAt(this.px, this.pz, this.py);
    if (this.py <= floor + 0.2) {
      this.vy = 8.4;
    }
  }

  private getEffectiveMagSize(weaponId: WeaponId): number {
    const base = WEAPON_SPECS[weaponId].magSize;
    return this.hasExtMag ? Math.ceil(base * 1.35) : base;
  }

  public triggerReload(): void {
    const armed = this.getArmedWeapon();
    if (
      !armed ||
      armed === 'knife' ||
      this.mode !== 'playing' ||
      this.inPlane ||
      this.knocked ||
      this.reloadTimerMs > 0 ||
      this.reserveAmmo <= 0
    ) {
      return;
    }
    this.weapon = armed;
    const spec = WEAPON_SPECS[armed];
    if (this.mags[armed] >= this.getEffectiveMagSize(armed)) return;
    this.reloadTimerMs = spec.reloadMs;
    this.burstShotsRemaining = 0;
    gameAudio.playReload();
  }

  public useConsumable(kind: 'medkit' | 'firstaid' | 'bandage' | 'cooldrink' | 'painkiller'): void {
    if (this.mode !== 'playing' || this.inPlane || this.knocked) return;
    if (kind === 'medkit') {
      if (this.medkits <= 0 || this.hp >= 100) return;
      this.medkits -= 1;
      this.hp = 100;
    } else if (kind === 'firstaid') {
      if (this.firstAids <= 0 || this.hp >= 75) return;
      this.firstAids -= 1;
      this.hp = Math.min(75, this.hp + 50);
    } else if (kind === 'bandage') {
      if (this.bandages <= 0 || this.hp >= 75) return;
      this.bandages -= 1;
      this.hp = Math.min(75, this.hp + 15);
    } else if (kind === 'cooldrink') {
      if (this.coolDrinks <= 0 || this.boost >= 100) return;
      this.coolDrinks -= 1;
      this.boost = Math.min(100, this.boost + 40);
    } else if (kind === 'painkiller') {
      if (this.painkillers <= 0 || this.boost >= 100) return;
      this.painkillers -= 1;
      this.boost = Math.min(100, this.boost + 60);
    }
    if (!this.isOffline) {
      this.lastLocalHealMs = performance.now();
      this.callbacks.sendWsMessage?.({ type: 'heal', hp: Math.round(this.hp) });
    }
    gameAudio.playPickup();
    this.emitHudNow();
  }

  public triggerMedkit(): void {
    if (this.medkits > 0 && this.hp < 100) {
      this.useConsumable('medkit');
    } else if (this.firstAids > 0 && this.hp < 75) {
      this.useConsumable('firstaid');
    } else if (this.bandages > 0 && this.hp < 75) {
      this.useConsumable('bandage');
    } else if (this.coolDrinks > 0 && this.boost < 100) {
      this.useConsumable('cooldrink');
    } else if (this.painkillers > 0 && this.boost < 100) {
      this.useConsumable('painkiller');
    }
  }

  public playEmote(emoteId: EmoteId): void {
    if (!this.settings.basic.playEmote) return;
    if (
      this.mode === 'playing' &&
      (this.inPlane || this.freefalling || this.parachuting || this.activeVehicleId || this.knocked || this.isSwimming)
    ) {
      return;
    }
    const spec = EMOTE_CATALOG.find((e) => e.id === emoteId) ?? EMOTE_CATALOG[0];
    this.activeEmote = spec.id;
    this.emoteRemainSec = spec.durationSec;
    this.emoteElapsedSec = 0;
    this.localRig?.setEmote?.(spec.id, 0);
    gameAudio.playEmote(spec.id);
    if (this.mode === 'title' && this.lobbyShowcaseGroup) {
      const sp = this.lobbyShowcaseGroup.position;
      this.spawnEmoteVfx(spec.accentHex, sp.x, sp.y + 0.095, sp.z, spec.id);
    } else if (this.mode === 'playing') {
      this.spawnEmoteVfx(spec.accentHex, this.px, this.py, this.pz, spec.id);
    }
    if (this.mode === 'title' && this.lobbyPetRig) {
      this.lobbyPetAction =
        spec.id === 'victory_dance' ||
        spec.id === 'disco_groove' ||
        spec.id === 'penguin_glide' ||
        spec.id === 'snowboard_shred' ||
        spec.id === 'champion_mvp'
          ? 'dance'
          : spec.id === 'frost_crown' || spec.id === 'fire_attitude'
          ? 'love'
          : 'jump';
      this.lobbyPetAnimUntil = this.elapsedSec + Math.min(2.6, spec.durationSec);
    }
    this.emitHudNow();
  }

  public throwGrenade(kind: 'frag' | 'smoke' | 'molotov'): void {
    if (
      this.mode !== 'playing' ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.activeVehicleId ||
      this.knocked
    ) {
      return;
    }
    if (kind === 'frag' && this.fragCount <= 0) return;
    if (kind === 'smoke' && this.smokeCount <= 0) return;
    if (kind === 'molotov' && this.molotovCount <= 0) return;

    if (kind === 'frag') this.fragCount -= 1;
    else if (kind === 'smoke') this.smokeCount -= 1;
    else this.molotovCount -= 1;

    this.camera.getWorldDirection(_rayDir);
    const geo =
      kind === 'molotov'
        ? new THREE.CylinderGeometry(0.08, 0.13, 0.34, 8)
        : new THREE.SphereGeometry(0.18, 8, 8);
    const mat = new THREE.MeshStandardMaterial({
      color: kind === 'frag' ? 0x16a34a : kind === 'molotov' ? 0xf97316 : 0x64748b,
      emissive: kind === 'molotov' ? 0xf59e0b : 0x000000,
      emissiveIntensity: kind === 'molotov' ? 0.65 : 0,
      roughness: 0.4,
      metalness: 0.45,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(this.px, this.py + 1.5, this.pz);
    this.scene.add(mesh);

    const vel = new THREE.Vector3(_rayDir.x * 20, Math.max(4.5, _rayDir.y * 18 + 6), _rayDir.z * 20);
    this.activeGrenades.push({
      kind,
      mesh,
      vel,
      fuseSec: kind === 'frag' ? 1.6 : kind === 'molotov' ? 2.4 : 1.15,
    });
    gameAudio.playPickup();
  }

  public toggleVehicle(): void {
    if (
      this.mode !== 'playing' ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.knocked
    ) {
      return;
    }
    if (this.activeVehicleId) {
      const veh = this.vehicleMeshes.get(this.activeVehicleId);
      if (veh) veh.state.driverId = null;
      this.activeVehicleId = null;
      this.vehicleSpeed = 0;
      const candidates: Array<[number, number]> = [
        [2.2, 0],
        [-2.2, 0],
        [0, -2.8],
        [0, 2.8],
        [0, 0],
      ];
      let bestPos = { x: this.px, z: this.pz };
      let bestScore = -1;
      for (const [ox, oz] of candidates) {
        const res = this.moveWithCollisions(this.px, this.pz, ox, oz, this.py, 0.58);
        const disp = Math.hypot(res.x - this.px, res.z - this.pz);
        const clearPath =
          disp < 0.25 ||
          this.hasLineOfSight(this.px, this.py + 1.1, this.pz, res.x, this.py + 1.1, res.z);
        if (clearPath && disp > bestScore && disp >= Math.hypot(ox, oz) * 0.72) {
          bestScore = disp;
          bestPos = res;
          break;
        }
      }
      if (bestScore < 0) {
        bestPos = this.resolveEntityCollisions(this.px, this.pz, this.py, 0.58);
      }
      this.px = bestPos.x;
      this.pz = bestPos.z;
      this.py = this.walkSurfaceHeightAt(this.px, this.pz, this.py);
      this.localRig.root.visible = this.perspective === 'tpp';
      return;
    }
    const nearby = this.findNearestVehicle();
    if (nearby && (!nearby.driverId || nearby.driverId === this.localPlayerId)) {
      this.activeVehicleId = nearby.id;
      nearby.driverId = this.localPlayerId;
      this.scoped = false;
      this.targetPeekLean = 0;
      this.posture = 'stand';
      this.localRig.setPosture('stand');
      this.px = nearby.x;
      this.py = nearby.y;
      this.pz = nearby.z;
      this.yaw = nearby.yaw + Math.PI;
      this.localRig.root.visible = false;
      // Daylight-only world: leave headlights toggled manually
      const equippedSkin =
        this.equippedVehicleSkins[nearby.kind] ??
        (nearby.kind === 'uaz' ? this.equippedVehicleSkins['uaz_closed'] : undefined) ??
        (nearby.kind === 'uaz_open' ? this.equippedVehicleSkins['uaz_closed'] : undefined);
      if (equippedSkin && equippedSkin !== DEFAULT_VEHICLE_SKIN) {
        nearby.skinId = equippedSkin;
        this.vehicleMeshes.get(nearby.id)?.rig.setSkin(equippedSkin);
      }
      gameAudio.playPickup();
    }
  }

  public toggleNearbyDoor(
    doorOverride?: InteractiveDoor,
    openerX = this.px,
    openerZ = this.pz,
    fromAuto = false
  ): boolean {
    const now = performance.now();
    if (!fromAuto && now - this.lastDoorToggleMs < 220) return false;
    const door = doorOverride ?? this.findNearestDoor();
    if (!door) return false;
    if (!fromAuto) {
      this.lastDoorToggleMs = now;
      // Prevent autoOpenDoors from fighting manual door toggles while standing in range
      this.autoOpenedDoors.add(door.id);
    }
    door.open = !door.open;
    if (door.open) {
      // 2-way smart hinge: always swing AWAY from whoever opens it (inside or outside)
      const dot = (openerX - door.doorX) * door.localPlusZX + (openerZ - door.doorZ) * door.localPlusZZ;
      door.openYaw = dot >= 0 ? Math.PI * 0.56 : -Math.PI * 0.56;
    } else if (Math.hypot(this.px - door.doorX, this.pz - door.doorZ) < 1.35) {
      // Safely push player just clear of the closing door leaf so they never get wedged inside
      const safe = this.resolveEntityCollisions(this.px, this.pz, this.py, 0.58);
      this.px = safe.x;
      this.pz = safe.z;
    }
    this.pendingDoorLocks.set(door.id, { open: door.open, untilMs: now + 1200 });
    gameAudio.playDoorToggle(door.open);
    if (!this.isOffline) {
      this.callbacks.sendWsMessage?.({ type: 'door:toggle', doorId: door.id, open: door.open });
    }
    this.emitHudNow();
    return true;
  }

  public setReviveHeld(holding: boolean): void {
    this.revivingHeld = holding;
  }

  public triggerInteract(): void {
    if (this.mode !== 'playing' || this.knocked) return;
    // Priority: Revive > Recall Tower > Door > AirDrop > Loot > Vehicle
    const knockedMate = this.findNearestKnockedTeammate();
    if (knockedMate) {
      this.revivingHeld = true;
      return;
    }
    const recallTower = this.findNearestReadyRecallTower();
    if (recallTower && this.deadRecallableTeammatesCount > 0) {
      this.triggerRecallTower();
      return;
    }
    const door = this.findNearestDoor();
    if (door) {
      this.toggleNearbyDoor(door);
      return;
    }
    const airDrop = this.findNearestAirDrop();
    if (airDrop) {
      this.lootAirDrop(airDrop);
      return;
    }
    const nearbyLoot = this.findNearestLoot();
    if (nearbyLoot) {
      this.pickupLootNode(nearbyLoot);
      return;
    }
    this.toggleVehicle();
  }

  private findNearestAirDrop(): AirDropState | null {
    let best: AirDropState | null = null;
    let bestD = 4.2;
    for (const entry of this.airDropRigs.values()) {
      const s = entry.state;
      if (s.looted || !s.landed) continue;
      const d = Math.hypot(s.x - this.px, s.z - this.pz);
      if (d < bestD && Math.abs(s.y - this.py) < 4.5) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  public lootAirDrop(drop: AirDropState): void {
    if (drop.looted) return;
    drop.looted = true;
    const entry = this.airDropRigs.get(drop.id);
    if (entry) {
      entry.rig.smokePlume.visible = false;
    }
    gameAudio.playPickup();
    const rewardWeapon: WeaponId = this.weapon === 'awm' ? 'm249' : 'awm';
    this.equipPickedUpWeapon(rewardWeapon);
    this.hasExtMag = true;
    this.hasComp = true;
    this.hasScope4x = true;
    this.bagLevel = 3;
    this.vestLevel = 3;
    this.helmetLevel = 3;
    this.armor = 100;
    this.helmetHp = 100;
    this.medkits = Math.min(10, this.medkits + 2);
    this.reserveAmmo = Math.min(500, this.reserveAmmo + 120);
    this.mags[rewardWeapon] = this.getEffectiveMagSize(rewardWeapon);
    this.localRig.setGearLevels(3, 3, 3, true);
    this.syncGlbLoadout();

    if (!this.isOffline) {
      this.callbacks.sendWsMessage?.({ type: 'airdrop:claim', dropId: drop.id });
      this.syncOnlineGear();
    }
  }

  private pickupLootNode(node: LootNodeState): void {
    this.applyLoot(node);
    this.markLootClaimed(node.id);
    if (!this.isOffline) {
      this.callbacks.sendWsMessage?.({ type: 'loot:claim', lootId: node.id });
    }
  }

  private findNearestDoor(): InteractiveDoor | null {
    let best: InteractiveDoor | null = null;
    let bestD = 4.5;
    for (const d of this.doors) {
      const dist = Math.hypot(d.doorX - this.px, d.doorZ - this.pz);
      if (dist < bestD && Math.abs(this.py - (d.doorY - 1.2)) < 2.15) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  private findNearestLoot(): LootNodeState | null {
    let best: LootNodeState | null = null;
    let bestD = 3.5;
    for (const item of this.lootMeshes.values()) {
      if (item.data.claimed) continue;
      const d = Math.hypot(item.data.x - this.px, item.data.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = item.data;
      }
    }
    return best;
  }

  private findNearestVehicle(): VehicleState | null {
    let best: VehicleState | null = null;
    let bestD = 4.8;
    for (const v of this.vehicleMeshes.values()) {
      const d = Math.hypot(v.state.x - this.px, v.state.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = v.state;
      }
    }
    return best;
  }

  private findNearestKnockedTeammate(): RemoteActorState | null {
    const source = this.isOffline ? this.offlineBots : this.remoteActors;
    let best: RemoteActorState | null = null;
    let bestD = 3.4;
    for (const a of source) {
      if (!a.alive || !a.knocked || a.id === this.localPlayerId || a.teamId !== this.localTeamId) {
        continue;
      }
      const d = Math.hypot(a.x - this.px, a.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  private getCapacityLimits() {
    const ammoCaps = [150, 240, 360, 500];
    const medCaps = [3, 5, 7, 10];
    const nadeCaps = [2, 4, 6, 9];
    const lvl = Math.min(3, Math.max(0, this.bagLevel));
    return {
      maxAmmo: ammoCaps[lvl],
      maxMeds: medCaps[lvl],
      maxNades: nadeCaps[lvl],
    };
  }

  private applyLoot(node: LootNodeState): void {
    gameAudio.playPickup();
    const caps = this.getCapacityLimits();
    const k = node.kind;
    if (k === 'medkit') {
      this.medkits = Math.min(caps.maxMeds, this.medkits + 1);
    } else if (k === 'firstaid') {
      this.firstAids = Math.min(caps.maxMeds + 2, this.firstAids + 1);
    } else if (k === 'bandage') {
      this.bandages = Math.min(15, this.bandages + 2);
    } else if (k === 'cooldrink') {
      this.coolDrinks = Math.min(8, this.coolDrinks + 1);
    } else if (k === 'painkiller') {
      this.painkillers = Math.min(6, this.painkillers + 1);
    } else if (k === 'vest1' || k === 'vest2' || k === 'vest3' || k === 'armor') {
      const lvl = k === 'vest3' ? 3 : k === 'vest2' ? 2 : k === 'vest1' ? 1 : Math.max(this.vestLevel, 2);
      const maxArm = lvl === 1 ? 40 : lvl === 2 ? 75 : 100;
      if (lvl >= this.vestLevel) {
        this.vestLevel = lvl;
        this.armor = Math.max(this.armor, maxArm);
        this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
        this.syncOnlineGear();
      }
    } else if (k === 'helmet1' || k === 'helmet2' || k === 'helmet3' || k === 'helmet') {
      const lvl = k === 'helmet3' ? 3 : k === 'helmet2' ? 2 : k === 'helmet1' ? 1 : Math.max(this.helmetLevel, 2);
      const maxH = lvl === 1 ? 40 : lvl === 2 ? 75 : 100;
      if (lvl >= this.helmetLevel) {
        this.helmetLevel = lvl;
        this.helmetHp = Math.max(this.helmetHp, maxH);
        this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
        this.syncOnlineGear();
      }
    } else if (k === 'ammo') {
      this.reserveAmmo = Math.min(caps.maxAmmo, this.reserveAmmo + 60);
    } else if (k === 'frag') {
      this.fragCount = Math.min(caps.maxNades, this.fragCount + 1);
    } else if (k === 'smoke') {
      this.smokeCount = Math.min(caps.maxNades, this.smokeCount + 1);
    } else if (k === 'molotov') {
      this.molotovCount = Math.min(caps.maxNades, this.molotovCount + 1);
    } else if (k === 'bag1') {
      this.bagLevel = Math.max(this.bagLevel, 1);
      this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
    } else if (k === 'bag2') {
      this.bagLevel = Math.max(this.bagLevel, 2);
      this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
    } else if (k === 'bag3') {
      this.bagLevel = 3;
      this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
    } else if (k === 'scope4x') {
      this.hasScope4x = true;
      this.availableAttachments.add('scope_4x');
      this.attachments.optic = 'scope_4x';
      this.syncScopeAndModsFromAttachments();
      this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, true);
    } else if (k === 'comp') {
      this.hasComp = true;
      this.availableAttachments.add('compensator');
      this.attachments.muzzle = 'compensator';
      this.syncScopeAndModsFromAttachments();
    } else if (k === 'extmag') {
      this.hasExtMag = true;
      this.availableAttachments.add('ext_mag');
      this.attachments.magazine = 'ext_mag';
      this.syncScopeAndModsFromAttachments();
      if (this.getArmedWeapon()) {
        this.mags[this.weapon] = this.getEffectiveMagSize(this.weapon);
      }
    } else if (k === 'jerrycan') {
      this.jerryCans = Math.min(4, this.jerryCans + 1);
    } else if (k === 'repairkit') {
      this.repairKits = Math.min(4, this.repairKits + 1);
    } else if (k === 'death_box') {
      const dl = node.deathLoot;
      if (dl) {
        this.firstAids = Math.min(caps.maxMeds + 2, this.firstAids + dl.medkits);
        this.armor = Math.min(100, this.armor + dl.armorBoost);
        this.vestLevel = Math.max(this.vestLevel, dl.armorBoost >= 50 ? 2 : 1);
        this.reserveAmmo = Math.min(caps.maxAmmo, this.reserveAmmo + dl.ammo);
        if (dl.bagLevel > this.bagLevel) {
          this.bagLevel = Math.min(3, dl.bagLevel);
        }
        this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
        this.syncOnlineGear();
        if (dl.weapon) {
          this.equipPickedUpWeapon(dl.weapon);
        }
      }
    } else if (ALL_WEAPON_IDS.includes(k as WeaponId)) {
      const picked = k as WeaponId;
      this.equipPickedUpWeapon(picked);
      if (picked !== 'knife') {
        this.reserveAmmo = Math.min(caps.maxAmmo, this.reserveAmmo + 45);
      }
    } else {
      const attSpec = getAttachmentSpec(k as AttachmentId);
      if (attSpec) {
        this.availableAttachments.add(attSpec.id);
        this.attachments[attSpec.slot] = attSpec.id;
        this.syncScopeAndModsFromAttachments();
        const armed = this.getArmedWeapon();
        if (armed) {
          this.localRig.setWeaponVisual(armed, this.attachments);
        }
      }
    }
    this.syncGlbLoadout();
  }

  private equipPickedUpWeapon(picked: WeaponId): void {
    const isSidearm = picked === 'p92' || picked === 'knife';
    if (isSidearm) {
      const old = this.weaponSlots.slot3;
      if (old && old !== picked) {
        this.addLootMesh({
          id: `drop_w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: old,
          x: this.px + 0.9,
          y: this.walkSurfaceHeightAt(this.px + 0.9, this.pz + 0.6),
          z: this.pz + 0.6,
          claimed: false,
        });
      }
      this.weaponSlots.slot3 = picked;
      this.mags[picked] = this.getEffectiveMagSize(picked);
      if (this.activeSlot === 0 || this.activeSlot === 3) {
        this.selectWeaponSlot(3);
      }
      return;
    }

    // Primary slot 1 or slot 2 (drop old weapon onto map if replacing)
    if (!this.weaponSlots.slot1) {
      this.weaponSlots.slot1 = picked;
      this.mags[picked] = this.getEffectiveMagSize(picked);
      this.selectWeaponSlot(1);
    } else if (!this.weaponSlots.slot2 && this.weaponSlots.slot1 !== picked) {
      this.weaponSlots.slot2 = picked;
      this.mags[picked] = this.getEffectiveMagSize(picked);
      this.selectWeaponSlot(2);
    } else {
      const replaceSlot: 1 | 2 = this.activeSlot === 2 ? 2 : 1;
      const old = replaceSlot === 1 ? this.weaponSlots.slot1 : this.weaponSlots.slot2;
      if (old && old !== picked) {
        this.addLootMesh({
          id: `drop_w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: old,
          x: this.px + 0.85,
          y: this.walkSurfaceHeightAt(this.px + 0.85, this.pz + 0.85),
          z: this.pz + 0.85,
          claimed: false,
        });
      }
      if (replaceSlot === 1) this.weaponSlots.slot1 = picked;
      else this.weaponSlots.slot2 = picked;
      this.mags[picked] = this.getEffectiveMagSize(picked);
      this.selectWeaponSlot(replaceSlot);
    }
  }

  private isDoorOpenById = (doorId: string): boolean => {
    return Boolean(this.doorMap.get(doorId)?.open);
  };

  private getRenderedTerrainHeightBound = (x: number, z: number): number => {
    return this.getRenderedTerrainHeightAt(x, z);
  };

  private resolveEntityCollisions(
    nx: number,
    nz: number,
    py: number,
    radius: number
  ): { x: number; z: number } {
    return sharedResolveEntityCollisions(this.colliders, this.isDoorOpenById, nx, nz, py, radius);
  }

  private moveWithCollisions(
    x: number,
    z: number,
    dx: number,
    dz: number,
    py: number,
    radius: number
  ): { x: number; z: number } {
    return sharedMoveWithCollisions(this.colliders, this.isDoorOpenById, x, z, dx, dz, py, radius);
  }

  private raycastWorldObstacle(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    minRayT = 0.08
  ): number {
    return sharedRaycastWorldObstacle(
      this.colliders,
      this.isDoorOpenById,
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      maxDist,
      this.getRenderedTerrainHeightBound,
      minRayT
    );
  }

  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    return sharedHasLineOfSight(
      this.colliders,
      this.isDoorOpenById,
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      this.getRenderedTerrainHeightBound
    );
  }

  private fireWeapon(): void {
    const armed = this.getArmedWeapon();
    if (
      this.fireCooldownMs > 0 ||
      this.reloadTimerMs > 0 ||
      this.matchPhase === 'boarding' ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.activeVehicleId ||
      this.knocked
    ) {
      return;
    }

    // Melee Attack: Fists (unarmed) or Knife
    if (!armed || armed === 'knife') {
      const meleeDmg = armed === 'knife' ? 65 : 28;
      const meleeRange = armed === 'knife' ? 3.2 : 2.9;
      const meleeLabel = armed === 'knife' ? 'Pahadi Knife' : 'Fists';
      this.fireCooldownMs = armed === 'knife' ? 390 : 420;
      this.triggerHaptic(24, 'shooting');
      gameAudio.playUiClick();

      this.camera.getWorldPosition(_rayOrig);
      this.camera.getWorldDirection(_rayDir);
      const enemyList = this.isOffline ? this.offlineBots : this.remoteActors;
      let bestId: string | null = null;
      let bestDist = meleeRange;
      for (const a of enemyList) {
        if (!a.alive || a.inPlane || a.inVehicleId || a.teamId === this.localTeamId) continue;
        const visSlot = this.rigPool.find((s) => s.assignedActorId === a.id);
        const ax = visSlot ? visSlot.curX : a.x;
        const ay = visSlot ? visSlot.curY : a.y;
        const az = visSlot ? visSlot.curZ : a.z;
        const distRaw = Math.hypot(a.x - this.px, a.z - this.pz);
        const distVis = Math.hypot(ax - this.px, az - this.pz);
        const dist = Math.min(distRaw, distVis);
        const dy = Math.abs(ay - this.py);
        if (
          dist <= bestDist &&
          dy <= 2.4 &&
          (this.hasLineOfSight(
            this.px,
            this.py + 1.25,
            this.pz,
            ax,
            ay + (a.knocked || a.posture === 'prone' ? 0.52 : 1.15),
            az
          ) ||
            this.hasLineOfSight(
              this.px,
              this.py + 1.25,
              this.pz,
              a.x,
              a.y + (a.knocked || a.posture === 'prone' ? 0.52 : 1.15),
              a.z
            ))
        ) {
          bestDist = dist;
          bestId = a.id;
        }
      }
      if (bestId && this.matchPhase !== 'warmup') {
        this.hitmarkerState = 'body';
        this.hitmarkerTimer = 0.22;
        gameAudio.playHitmarker(false);
        this.spawnBloodSplatter(this.px - Math.sin(this.yaw) * 1.4, this.py + 1.1, this.pz - Math.cos(this.yaw) * 1.4, 9);
        if (this.isOffline) {
          const bot = this.offlineBots.find((b) => b.id === bestId);
          if (bot && bot.alive) {
            this.damageOfflineBot(bot, meleeDmg, meleeLabel, false, true);
          }
        } else {
          this.callbacks.sendWsMessage?.({
            type: 'hit',
            targetId: bestId,
            headshot: false,
            weapon: armed ?? 'knife',
            melee: !armed,
          });
        }
      }
      return;
    }

    const spec = WEAPON_SPECS[armed];
    if (this.mags[armed] <= 0) {
      this.burstShotsRemaining = 0;
      if (this.settings.advanced.autoReload) {
        this.triggerReload();
      }
      return;
    }

    const activeFireMode = this.getActiveFireMode(armed);
    if (activeFireMode === 'single') {
      if (!this.triggerReleasedSinceShot) return;
      this.triggerReleasedSinceShot = false;
      this.burstShotsRemaining = 0;
    } else if (activeFireMode === 'burst') {
      if (this.burstShotsRemaining > 0) {
        this.burstShotsRemaining -= 1;
      } else {
        if (!this.triggerReleasedSinceShot) return;
        this.triggerReleasedSinceShot = false;
        this.burstShotsRemaining = Math.min(2, Math.max(0, this.mags[armed] - 1));
      }
    } else {
      this.burstShotsRemaining = 0;
    }

    this.mags[armed] -= 1;
    if (this.mags[armed] <= 0) this.burstShotsRemaining = 0;
    this.fireCooldownMs =
      activeFireMode === 'burst'
        ? Math.round(spec.fireRateMs * 0.86)
        : spec.fireRateMs;
    const modeRecoilMult =
      activeFireMode === 'single' ? 0.78 : activeFireMode === 'burst' ? 0.85 : 1.0;
    const recoilMult = (this.hasComp ? 0.62 : 1.0) * modeRecoilMult;
    const postureMult = this.posture === 'prone' ? 0.48 : this.posture === 'crouch' ? 0.72 : 1.0;
    this.cameraShake = Math.max(
      this.cameraShake,
      (isSniperCategory(spec.category) ? 0.36 : isShotgunCategory(spec.category) ? 0.28 : 0.1) * recoilMult * postureMult
    );
    this.muzzleTimer = 0.05;
    const kick =
      (isSniperCategory(spec.category) ? 0.08 : isShotgunCategory(spec.category) ? 0.065 : 0.032) *
      modeRecoilMult;
    gsap.fromTo(
      this.weaponSpringState,
      { recoilZ: -kick, recoilPitch: -kick * 2.4 },
      { recoilZ: 0, recoilPitch: 0, duration: 0.16, ease: 'power2.out', overwrite: 'auto' }
    );
    this.triggerHaptic(isSniperCategory(spec.category) ? 45 : 18, 'shooting');
    gameAudio.playGunshot(armed, this.attachments.muzzle === 'suppressor');

    const pellets = spec.pellets ?? 1;
    this.camera.getWorldPosition(_rayOrig);
    const isFppGround =
      this.perspective === 'fpp' &&
      !this.inPlane &&
      !this.freefalling &&
      !this.parachuting &&
      !this.activeVehicleId;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const playerEyeX = this.px + cosY * (this.peekLean * 0.48);
    const playerEyeY =
      this.py + (this.posture === 'prone' ? 0.55 : this.posture === 'crouch' ? 1.05 : 1.45);
    const playerEyeZ = this.pz - sinY * (this.peekLean * 0.48);

    // Stage 1: Find exact crosshair convergence point along center camera ray
    this.camera.getWorldDirection(_rayDir);
    const camPlayerT = Math.max(
      0,
      (playerEyeX - _rayOrig.x) * _rayDir.x +
        (playerEyeY - _rayOrig.y) * _rayDir.y +
        (playerEyeZ - _rayOrig.z) * _rayDir.z
    );
    const obstacleMinT = isFppGround || this.scoped ? 0.08 : Math.max(0.08, camPlayerT + 0.12);
    const centerObsDist = this.raycastWorldObstacle(
      _rayOrig.x,
      _rayOrig.y,
      _rayOrig.z,
      _rayDir.x,
      _rayDir.y,
      _rayDir.z,
      spec.range + obstacleMinT,
      obstacleMinT
    );
    const enemyList = this.isOffline ? this.offlineBots : this.remoteActors;
    let centerEnemyDist = centerObsDist;
    for (const a of enemyList) {
      if (!a.alive || a.inPlane || a.inVehicleId || a.teamId === this.localTeamId) continue;
      const visSlot = this.rigPool.find((s) => s.assignedActorId === a.id);
      const ax = visSlot ? visSlot.curX : a.x;
      const ay = visSlot ? visSlot.curY : a.y;
      const az = visSlot ? visSlot.curZ : a.z;
      const testHeights =
        a.posture === 'prone' || a.knocked
          ? [0.35, 0.58]
          : a.posture === 'crouch'
          ? [0.55, 0.92, 1.24]
          : [0.5, 0.95, 1.32, 1.64];
      for (const hOff of testHeights) {
        _v3.set(ax, ay + hOff, az);
        const toT = _v1.copy(_v3).sub(_rayOrig);
        const proj = toT.dot(_rayDir);
        if (proj > obstacleMinT && proj < centerEnemyDist + 0.35 && toT.lengthSq() - proj * proj < 0.85 * 0.85) {
          centerEnemyDist = proj;
        }
      }
    }
    const aimPointX = _rayOrig.x + _rayDir.x * centerEnemyDist;
    const aimPointY = _rayOrig.y + _rayDir.y * centerEnemyDist;
    const aimPointZ = _rayOrig.z + _rayDir.z * centerEnemyDist;

    const isMoving =
      Math.hypot(this.mobileMoveX, this.mobileMoveZ) > 0.12 ||
      this.heldKeys.has('KeyW') ||
      this.heldKeys.has('KeyA') ||
      this.heldKeys.has('KeyS') ||
      this.heldKeys.has('KeyD');
    const moveSpreadMult = isMoving && !this.scoped ? 1.24 : 1.0;

    for (let p = 0; p < pellets; p++) {
      // Stage 2: Cast from player eye/muzzle convergence toward exact crosshair target with crisp ADS precision
      _rayOrig.set(playerEyeX, playerEyeY, playerEyeZ);
      _rayDir.set(aimPointX - playerEyeX, aimPointY - playerEyeY, aimPointZ - playerEyeZ);
      if (_rayDir.lengthSq() < 0.0001) {
        this.camera.getWorldDirection(_rayDir);
      } else {
        _rayDir.normalize();
      }
      const spread =
        (this.scoped ? spec.spread * 0.08 : spec.spread * 0.42) * recoilMult * postureMult * moveSpreadMult;
      _rayDir.x += (Math.random() - 0.5) * spread;
      _rayDir.y += (Math.random() - 0.5) * spread;
      _rayDir.z += (Math.random() - 0.5) * spread;
      _rayDir.normalize();

      const targetMinT = 0.08;
      const obstacleDist = this.raycastWorldObstacle(
        _rayOrig.x,
        _rayOrig.y,
        _rayOrig.z,
        _rayDir.x,
        _rayDir.y,
        _rayDir.z,
        spec.range,
        targetMinT
      );

      let hitId: string | null = null;
      let hitDist = obstacleDist;
      const hitPoint = _v2;
      let isHeadshot = false;
      let hitDummy = false;

      const bodyRadius = this.settings.basic.aimAssist ? 0.92 : 0.74;
      const headRadius = this.settings.basic.aimAssist ? 0.56 : 0.44;
      const bodyConeSq = bodyRadius * bodyRadius;
      const headConeSq = headRadius * headRadius;

      for (const a of enemyList) {
        if (!a.alive || a.inPlane || a.inVehicleId || a.teamId === this.localTeamId) continue;
        const visSlot = this._rigByActorId.get(a.id);
        const visX = visSlot && Number.isFinite(visSlot.curX) ? visSlot.curX : a.x;
        const visY = visSlot && Number.isFinite(visSlot.curY) ? visSlot.curY : a.y;
        const visZ = visSlot && Number.isFinite(visSlot.curZ) ? visSlot.curZ : a.z;
        const authX = Number.isFinite(a.x) ? a.x : visX;
        const authY = Number.isFinite(a.y) ? a.y : visY;
        const authZ = Number.isFinite(a.z) ? a.z : visZ;
        const hasVisDelta = Math.hypot(visX - authX, visY - authY, visZ - authZ) > 0.06;

        const sphereHeights: Array<{ h: number; isHead: boolean }> =
          a.knocked || a.posture === 'prone'
            ? [
                { h: 0.28, isHead: false },
                { h: 0.56, isHead: true },
              ]
            : a.posture === 'crouch'
            ? [
                { h: 0.46, isHead: false },
                { h: 0.9, isHead: false },
                { h: 1.24, isHead: true },
              ]
            : [
                { h: 0.44, isHead: false },
                { h: 0.92, isHead: false },
                { h: 1.32, isHead: false },
                { h: 1.64, isHead: true },
              ];

        const posCount = hasVisDelta ? 2 : 1;
        for (let pi = 0; pi < posCount; pi++) {
          const tx = pi === 0 ? visX : authX;
          const ty = pi === 0 ? visY : authY;
          const tz = pi === 0 ? visZ : authZ;
          for (const sh of sphereHeights) {
            _v3.set(tx, ty + sh.h, tz);
            const toTarget = _v1.copy(_v3).sub(_rayOrig);
            const proj = toTarget.dot(_rayDir);
            if (proj < targetMinT || proj > hitDist + 0.55) continue;
            const closestSq = toTarget.lengthSq() - proj * proj;
            const maxSq = sh.isHead ? headConeSq : bodyConeSq;
            if (closestSq < maxSq) {
              const candX = _rayOrig.x + _rayDir.x * proj;
              const candY = _rayOrig.y + _rayDir.y * proj;
              const candZ = _rayOrig.z + _rayDir.z * proj;
              const headOff = a.knocked || a.posture === 'prone' ? 0.6 : 1.66;
              const hasEyeLos =
                this.hasLineOfSight(playerEyeX, playerEyeY, playerEyeZ, tx, ty + sh.h, tz) ||
                this.hasLineOfSight(playerEyeX, playerEyeY, playerEyeZ, candX, candY, candZ) ||
                this.hasLineOfSight(playerEyeX, playerEyeY, playerEyeZ, tx, ty + headOff, tz) ||
                (hasVisDelta &&
                  this.hasLineOfSight(playerEyeX, playerEyeY, playerEyeZ, authX, authY + sh.h, authZ));
              if (!hasEyeLos) {
                continue;
              }
              hitDist = proj;
              hitId = a.id;
              hitPoint.set(candX, candY, candZ);
              isHeadshot = sh.isHead;
            }
          }
        }
      }

      if (this.modeVariant === 'training') {
        for (const td of this.trainingDummies) {
          _v3.set(td.group.position.x, td.group.position.y + 1.25, td.group.position.z);
          const toTarget = _v1.copy(_v3).sub(_rayOrig);
          const proj = toTarget.dot(_rayDir);
          if (proj < targetMinT || proj > hitDist) continue;
          const closestSq = toTarget.lengthSq() - proj * proj;
          if (closestSq < 0.72 * 0.72) {
            hitDist = proj;
            hitId = td.id;
            hitDummy = true;
            hitPoint.copy(_rayOrig).addScaledVector(_rayDir, proj);
            isHeadshot = hitPoint.y > td.group.position.y + 1.65;
          }
        }
      }

      if (!this.glbController?.getMuzzleWorldPosition(_v1)) {
        this.localRig.muzzlePoint.getWorldPosition(_v1);
      }
      if (p === 0) {
        if (!isSniperCategory(spec.category)) {
          this.spawnShellCasing(
            playerEyeX + cosY * 0.24,
            playerEyeY - 0.08,
            playerEyeZ - sinY * 0.24,
            this.yaw
          );
        }
        this.spawnDustPuff(
          _v1.x,
          _v1.y,
          _v1.z,
          0.34,
          0.32,
          0.26,
          0xdbeafe,
          _rayDir.x * 1.4,
          0.45,
          _rayDir.z * 1.4
        );
      }
      if (hitId) {
        const tx = hitPoint.x - _v1.x;
        const ty = hitPoint.y - _v1.y;
        const tz = hitPoint.z - _v1.z;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        this.spawnTracer(_v1.x, _v1.y, _v1.z, tx / tLen, ty / tLen, tz / tLen, tLen);
      } else {
        const aimT = Math.min(obstacleDist, 65);
        const ax = _rayOrig.x + _rayDir.x * aimT - _v1.x;
        const ay = _rayOrig.y + _rayDir.y * aimT - _v1.y;
        const az = _rayOrig.z + _rayDir.z * aimT - _v1.z;
        const aLen = Math.hypot(ax, ay, az) || 1;
        this.spawnTracer(_v1.x, _v1.y, _v1.z, ax / aLen, ay / aLen, az / aLen, aLen);
      }

      if (!this.isOffline && p === 0 && this.matchPhase !== 'warmup') {
        this.callbacks.sendWsMessage?.({ type: 'fire', dx: _rayDir.x, dy: _rayDir.y, dz: _rayDir.z });
      }

      if (!hitId && obstacleDist < spec.range + obstacleMinT) {
        const hitX = _rayOrig.x + _rayDir.x * obstacleDist;
        const hitY = _rayOrig.y + _rayDir.y * obstacleDist;
        const hitZ = _rayOrig.z + _rayDir.z * obstacleDist;
        this.spawnSparks(hitX, hitY, hitZ, 6);
        if (p === 0 && obstacleDist < 65) {
          this.spawnDustPuff(hitX, hitY, hitZ, 0.72, 0.48, 0.56, 0xcbd5e1, 0, 0.95, 0);
        }
      }

      if (hitId) {
        if (this.modeVariant === 'training' || this.matchPhase !== 'warmup') {
          if (hitDummy) {
            const dmg = resolveCombatDamage({
              weaponDamage: spec.damage,
              category: spec.category,
              isHeadshot,
              distanceM: hitDist,
              weaponRange: spec.range,
              knocked: false,
              vestLevel: 0,
              vestHp: 0,
              helmetLevel: 0,
              helmetHp: 0,
            }).hpDamage;
            this.lastTrainingHitDmg = dmg;
            this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, 8);
            this.hitmarkerState = isHeadshot ? 'head' : 'body';
            this.hitmarkerTimer = 0.24;
            gameAudio.playHitmarker(isHeadshot && this.settings.advanced.headshotSound);
            this.triggerHaptic(28, 'damage');
            continue;
          }
          this.spawnBloodSplatter(hitPoint.x, hitPoint.y, hitPoint.z, isHeadshot ? 15 : 10);
          this.hitmarkerState = isHeadshot ? 'head' : 'body';
          this.hitmarkerTimer = 0.22;
          gameAudio.playHitmarker(isHeadshot && this.settings.advanced.headshotSound);
          gameAudio.playEnemyHitCry();
          this.triggerHaptic(28, 'damage');
          if (isSniperCategory(spec.category) || isHeadshot) {
            this.hitstopSec = 0.03;
          }

          if (this.isOffline) {
            const bot = this.offlineBots.find((b) => b.id === hitId);
            if (bot && bot.alive) {
              const targetDist = Math.hypot(bot.x - this.px, bot.z - this.pz);
              const res = resolveCombatDamage({
                weaponDamage: spec.damage,
                category: spec.category,
                isHeadshot,
                distanceM: targetDist,
                weaponRange: spec.range,
                knocked: bot.knocked,
                vestLevel: bot.vestLevel ?? 0,
                vestHp: bot.armor,
                helmetLevel: bot.helmetLevel ?? 0,
                helmetHp: bot.helmetHp ?? 0,
              });
              bot.vestLevel = res.nextVestLevel;
              bot.armor = res.nextVestHp;
              bot.helmetLevel = res.nextHelmetLevel;
              bot.helmetHp = res.nextHelmetHp;
              this.damageOfflineBot(bot, res.hpDamage, spec.name, isHeadshot, true);
            }
          } else {
            const ra = this.remoteActors.find((a) => a.id === hitId);
            const targetDist = ra ? Math.hypot(ra.x - this.px, ra.z - this.pz) : hitDist;
            this.callbacks.sendWsMessage?.({
              type: 'hit',
              targetId: hitId,
              headshot: isHeadshot,
              distanceM: Math.round(targetDist),
              weapon: armed,
            });
          }
        }
      }
    }
  }

  private syncOnlineStateNow(): void {
    if (this.isOffline) return;
    this.netSyncAccum = 0;
    this.callbacks.sendWsMessage?.({
      type: 'state',
      x: this.px,
      y: this.py,
      z: this.pz,
      yaw: this.yaw + Math.PI,
      peekLean: this.peekLean,
      freefalling: this.freefalling,
      parachuting: this.parachuting,
      inPlane: this.inPlane,
      posture: this.posture,
      vaulting: this.vaultState !== null,
      inVehicleId: this.activeVehicleId,
      weapon: this.getArmedWeapon() ?? 'knife',
      activeEmote: this.activeEmote,
    });
  }

  private syncOnlineGear(): void {
    if (this.isOffline) return;
    this.callbacks.sendWsMessage?.({
      type: 'gear',
      armor: Math.round(this.armor),
      vestLevel: this.vestLevel,
      helmetLevel: this.helmetLevel,
      helmetHp: Math.round(this.helmetHp),
    });
  }

  private damageOfflineBot(
    bot: LocalBotState,
    dmg: number,
    weaponName: string,
    isHeadshot = false,
    byLocalPlayer = true,
    attackerBot?: LocalBotState
  ): void {
    if (!bot.alive) return;
    const dealt = Number.isFinite(dmg) ? Math.max(1, Math.round(dmg)) : 12;
    bot.lastAttackerWeapon = weaponName;
    bot.lastAttackerIsPlayer = byLocalPlayer;
    bot.lastAttackerBot = attackerBot;
    if (byLocalPlayer) {
      this.localDamageDealt += dealt;
    } else if (attackerBot) {
      attackerBot.damageDealt = (attackerBot.damageDealt ?? 0) + dealt;
    }
    if (Number.isFinite(bot.x) && Number.isFinite(bot.y) && Number.isFinite(bot.z)) {
      this.spawnBloodSplatter(bot.x, bot.y + (bot.knocked ? 0.55 : 1.1), bot.z, 8);
    }
    if (!Number.isFinite(bot.hp)) bot.hp = 0;
    if (!Number.isFinite(bot.bleedHp)) bot.bleedHp = 0;
    if (bot.knocked) {
      bot.bleedHp = Math.max(0, bot.bleedHp - dealt);
      if (bot.bleedHp <= 0) {
        this.eliminateOfflineBot(bot, weaponName, isHeadshot, byLocalPlayer, attackerBot);
      }
      return;
    }

    bot.hp -= dealt;
    if (bot.hp <= 0) {
      if (!this.modeVariant.startsWith('tdm_')) {
        const hasStandingMate = this.offlineBots.some(
          (m) => m.alive && !m.knocked && m.id !== bot.id && m.teamId === bot.teamId
        );
        if (hasStandingMate) {
          bot.knocked = true;
          bot.hp = 100;
          bot.bleedHp = 100;
          if (byLocalPlayer) {
            this.lastKillEvent = {
              id: `ke_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              victim: bot.name,
              weapon: weaponName,
              headshot: isHeadshot,
              knocked: true,
              timestamp: Date.now(),
            };
          }
          return;
        }
      }
      this.eliminateOfflineBot(bot, weaponName, isHeadshot, byLocalPlayer, attackerBot);
    }
  }

  private eliminateOfflineBot(
    bot: LocalBotState,
    weaponName: string,
    isHeadshot = false,
    byLocalPlayer = true,
    attackerBot?: LocalBotState
  ): void {
    bot.hp = 0;
    bot.alive = false;
    bot.knocked = false;
    if (byLocalPlayer) {
      this.kills += 1;
    } else if (attackerBot) {
      attackerBot.kills += 1;
    }
    this.spawnKillShockwave(bot.x, bot.y + 1.0, bot.z);
    this.spawnBloodSplatter(bot.x, bot.y + 1.0, bot.z, 16);
    this.spawnGroundBloodPool(bot.x, bot.z);
    if (!this.modeVariant.startsWith('tdm_')) {
      this.spawnOfflineDeathBox(bot);
    } else {
      if (bot.teamId === this.localTeamId) {
        this.tdmRedScore += 1;
      } else {
        this.tdmBlueScore += 1;
      }
      this.tdmRespawnQueue.push({ bot, timerSec: 3.0 });
      if (this.tdmBlueScore >= 40) {
        this.mode = 'ended';
        const res = this.buildMatchEndResult(true, 1, 'Blue Squad (TDM)', true);
        this.showVictoryPodium(res.winningTeam ?? []);
        this.callbacks.onMatchEnd(res);
        return;
      }
      if (this.tdmRedScore >= 40) {
        this.mode = 'ended';
        this.callbacks.onMatchEnd(this.buildMatchEndResult(false, 2, 'Red Squad (TDM)', true));
        return;
      }
    }

    gameAudio.playKillConfirm();
    gameAudio.playEnemyDeathCry();
    if (byLocalPlayer) {
      this.lastKillEvent = {
        id: `ke_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        victim: bot.name,
        weapon: weaponName,
        headshot: isHeadshot,
        timestamp: Date.now(),
      };
      this.callbacks.onKillFeed({
        id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        killer: this.localName,
        victim: bot.name,
        weapon: weaponName,
        timestamp: Date.now(),
      });
    }

    if (!this.modeVariant.startsWith('tdm_')) {
      const localStanding = bot.teamId === this.localTeamId && this.alive && !this.knocked;
      const anyStandingInTeam =
        localStanding ||
        this.offlineBots.some((m) => m.alive && !m.knocked && m.teamId === bot.teamId);
      if (!anyStandingInTeam) {
        this.offlineBots.forEach((m) => {
          if (m.alive && m.teamId === bot.teamId && m.knocked) {
            m.alive = false;
            m.knocked = false;
            this.spawnOfflineDeathBox(m);
          }
        });
        if (bot.teamId === this.localTeamId && this.alive && this.knocked) {
          this.alive = false;
          this.knocked = false;
          this.hp = 0;
          if (this.mode === 'playing') {
            this.mode = 'ended';
            const remainingAlive = this.offlineBots.filter((m) => m.alive).length + 1;
            this.callbacks.onMatchEnd(
              this.buildMatchEndResult(false, Math.max(2, remainingAlive), attackerBot?.name ?? weaponName, false)
            );
            return;
          }
        }
      }
    }

    this.recomputeOfflineAliveAndWin();
  }

  private buildMatchEndResult(
    won: boolean,
    placement: number,
    winnerName: string,
    isTdm = false,
    snapshot?: RoomSnapshot
  ): MatchEndResult {
    if (snapshot?.winningTeam && snapshot.winningTeam.length > 0) {
      return {
        won,
        kills: this.kills,
        damageDealt: this.localDamageDealt,
        placement,
        winnerName: snapshot.winnerName ?? winnerName,
        mvpName: snapshot.mvpName ?? snapshot.winningTeam[0]?.name,
        mvpKills: snapshot.mvpKills ?? snapshot.winningTeam[0]?.kills,
        mvpDamage: snapshot.mvpDamage ?? snapshot.winningTeam[0]?.damageDealt,
        winningTeam: snapshot.winningTeam,
        medals: snapshot.medals ?? (won ? ['Chicken Dinner Winner Medal', 'Himachal Conqueror'] : []),
        isTdm,
      };
    }

    const source = this.isOffline ? this.offlineBots : this.remoteActors;
    const rawMates = source.filter((a) => a.teamId === this.localTeamId && a.id !== this.localPlayerId);
    const members: MatchWinnerMember[] = [
      {
        id: this.localPlayerId,
        name: this.localName,
        kills: this.kills,
        damageDealt: this.localDamageDealt,
        alive: this.alive,
        isMvp: false,
        isLocal: true,
        creatureId: this.localCreature,
        skinId: this.localSkin,
        equippedSkins: this.localEquippedSkins,
      },
      ...rawMates.map((m) => ({
        id: m.id,
        name: m.name,
        kills: m.kills,
        damageDealt: m.damageDealt ?? m.kills * 115,
        alive: m.alive,
        isMvp: false,
        isLocal: false,
        creatureId: m.creatureId,
        skinId: m.skinId,
        equippedSkins: m.equippedSkins,
      })),
    ];

    if (!won && !this.isOffline && snapshot) {
      const winnerActor = snapshot.actors.find((a) => a.id === snapshot.winnerId);
      const winTeamId = winnerActor?.teamId;
      if (winTeamId) {
        const winMembers = snapshot.actors
          .filter((a) => a.teamId === winTeamId)
          .map((m) => ({
            id: m.id,
            name: m.name,
            kills: m.kills,
            damageDealt: m.damageDealt ?? m.kills * 115,
            alive: m.alive,
            isMvp: false,
            isLocal: m.id === this.localPlayerId,
            creatureId: m.creatureId,
            skinId: m.skinId,
            equippedSkins: m.equippedSkins,
          }));
        if (winMembers.length > 0) {
          winMembers.sort((a, b) => b.kills * 120 + b.damageDealt - (a.kills * 120 + a.damageDealt));
          winMembers[0].isMvp = true;
          return {
            won: false,
            kills: this.kills,
            damageDealt: this.localDamageDealt,
            placement,
            winnerName,
            mvpName: winMembers[0].name,
            mvpKills: winMembers[0].kills,
            mvpDamage: winMembers[0].damageDealt,
            winningTeam: winMembers.slice(0, 4),
            medals: [],
            isTdm,
          };
        }
      }
    }

    members.sort((a, b) => b.kills * 120 + b.damageDealt - (a.kills * 120 + a.damageDealt));
    if (members[0]) members[0].isMvp = true;
    const mvp = members[0];
    const medals: string[] = [];
    if (won) {
      medals.push(isTdm ? 'TDM Arena Champion Medal' : 'Winner Chicken Dinner Medal');
      if (mvp?.isLocal) medals.push('Match MVP Gold Star');
      if (this.kills >= 5) medals.push('Himachal Terminator Medal');
      if (members.length > 1 && members.every((m) => m.alive)) medals.push('Full Squad Survival');
    } else if (this.kills >= 4) {
      medals.push('Combat Ace Medal');
    }

    return {
      won,
      kills: this.kills,
      damageDealt: this.localDamageDealt,
      placement,
      winnerName: mvp?.name ?? winnerName,
      mvpName: mvp?.name,
      mvpKills: mvp?.kills,
      mvpDamage: mvp?.damageDealt,
      winningTeam: members.slice(0, 4),
      medals,
      isTdm,
    };
  }

  private ensureVictoryPodiumGroup(): THREE.Group {
    if (this.victoryPodiumGroup) return this.victoryPodiumGroup;
    const grp = new THREE.Group();

    const marbleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0x92400e,
      emissiveIntensity: 0.32,
    });

    const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.34, 36), marbleMat);
    baseStep.position.y = 0.17;
    const goldTrim = new THREE.Mesh(new THREE.CylinderGeometry(5.65, 5.65, 0.08, 36), goldMat);
    goldTrim.position.y = 0.35;
    const centerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.32, 24), marbleMat);
    centerPlinth.position.set(0, 0.5, 0);
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.25, 36), goldMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.67, 0);
    grp.add(baseStep, goldTrim, centerPlinth, centerRing);

    // Sculpted 3D Golden Winner Trophy Statue behind the squad
    const statue = new THREE.Group();
    statue.position.set(0, 0.34, -2.5);
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.1, 1.65), marbleMat);
    pedestal.position.y = 0.55;
    const pedCap = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 1.8), goldMat);
    pedCap.position.y = 1.14;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.15, 12), goldMat);
    torso.position.y = 1.85;
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 0.46), goldMat);
    shoulders.position.y = 2.3;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), goldMat);
    head.position.y = 2.75;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 6), goldMat);
    crown.position.y = 3.12;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.12), goldMat);
    wingL.position.set(-0.72, 2.55, -0.1);
    wingL.rotation.z = 0.55;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.12), goldMat);
    wingR.position.set(0.72, 2.55, -0.1);
    wingR.rotation.z = -0.55;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 8, 32), goldMat);
    halo.position.set(0, 2.55, -0.15);
    statue.add(pedestal, pedCap, torso, shoulders, head, crown, wingL, wingR, halo);
    grp.add(statue);

    const spot = new THREE.PointLight(0xfde047, 3.4, 16, 1.4);
    spot.position.set(0, 4.4, 2.6);
    const rim = new THREE.PointLight(0x38bdf8, 1.6, 14, 1.5);
    rim.position.set(-2.5, 3.2, -3.2);
    grp.add(spot, rim);

    grp.visible = false;
    this.scene.add(grp);
    this.victoryPodiumGroup = grp;
    this.victoryStatueGroup = statue;
    return grp;
  }

  private showVictoryPodium(winningTeam: MatchWinnerMember[]): void {
    const grp = this.ensureVictoryPodiumGroup();
    const px = 0;
    const pz = -12;
    const py = this.walkSurfaceHeightAt(px, pz);
    this.victoryAnchor = { x: px, y: py, z: pz };
    grp.position.set(px, py, pz);
    grp.visible = true;
    this.victoryActive = true;

    this.cargoPlaneGroup.visible = false;
    this.zoneMesh.visible = false;
    this.nextZoneMesh.visible = false;
    this.redZoneMesh.visible = false;
    this.scoped = false;

    this.localRig.root.visible = true;
    this.localRig.setPosture('stand');
    this.localRig.setKnockState(false);
    this.localRig.setParachuteOpen(false);
    this.localRig.setUnarmed(false);
    this.localRig.setLobbyPose(true);
    this.localRig.setGearLevels(
      0,
      this.localCreature === 'survivor_classic' ||
        this.localEquippedSkins.helmet !== DEFAULT_EQUIPPED_SKINS.helmet
        ? 3
        : 0,
      this.localEquippedSkins.bag !== DEFAULT_EQUIPPED_SKINS.bag ? 1 : 0,
      false
    );
    this.localRig.root.position.set(px, py + 0.66, pz + 0.1);
    this.localRig.root.rotation.y = 0;
    this.localRig.root.scale.setScalar(1);

    if (this.inGamePetRig) {
      this.inGamePetRig.root.visible = true;
      this.inGamePetRig.root.position.set(px + 1.05, py + 0.38, pz + 0.95);
      this.inGamePetRig.root.rotation.y = -0.25;
    }

    // Place up to 3 teammates from rigPool on podium flanks
    for (const slot of this.rigPool) {
      slot.rig.root.visible = false;
    }
    const mates = winningTeam.filter((m) => !m.isLocal).slice(0, 3);
    const offsets = [
      { x: -1.75, y: 0.36, z: 0.55 },
      { x: 1.75, y: 0.36, z: 0.55 },
      { x: -3.05, y: 0.34, z: 1.15 },
    ];
    mates.forEach((m, idx) => {
      const slot = this.rigPool[idx];
      if (!slot) return;
      const off = offsets[idx];
      slot.assignedActorId = m.id;
      const cid = m.creatureId ?? 'commando';
      slot.rig.setAppearance(m.skinId ?? 'default', cid, m.equippedSkins);
      slot.rig.setPosture('stand');
      slot.rig.setKnockState(false);
      slot.rig.setParachuteOpen(false);
      slot.rig.setLobbyPose(true);
      slot.rig.setGearLevels(0, cid === 'survivor_classic' ? 3 : 0, 0, false);
      slot.rig.setTeamMarker(true, false, idx + 2);
      slot.rig.root.visible = true;
      slot.rig.root.position.set(px + off.x, py + off.y, pz + off.z);
      slot.rig.root.rotation.y = idx === 0 ? 0.18 : idx === 1 ? -0.18 : 0.28;
      if (
        hasCachedSampleGltfTemplate() &&
        !shouldUseBuiltinRealisticRig(cid, m.equippedSkins?.xsuit)
      ) {
        if (!slot.glbBot || slot.glbCreatureId !== cid) {
          if (slot.glbBot) {
            slot.rig.root.remove(slot.glbBot.root);
            slot.glbBot.dispose();
          }
          slot.glbBot = new GlbBotAnimator(this.settings.shadowsEnabled, cid, m.equippedSkins, this.textures);
          slot.glbCreatureId = cid;
          slot.glbOutfitSkin = m.equippedSkins?.outfit ?? '';
          slot.rig.root.add(slot.glbBot.root);
        }
        slot.glbBot.setAppearance(cid, m.equippedSkins, 'm416lite', 0, cid === 'survivor_classic' ? 3 : 0, 0);
        slot.glbBot.root.visible = true;
        slot.rig.setProceduralBodyVisible?.(false);
      } else {
        if (slot.glbBot) slot.glbBot.root.visible = false;
        slot.rig.setProceduralBodyVisible?.(true);
      }
    });
  }

  private resolveActorSeparation(): void {
    const minDist = 0.92;
    const minDistSq = minDist * minDist;
    const playerStanding =
      this.alive &&
      !this.inPlane &&
      !this.freefalling &&
      !this.parachuting &&
      !this.activeVehicleId &&
      !this.vaultState &&
      this.matchPhase !== 'boarding';

    if (this.isOffline) {
      const bots = this.offlineBots;
      const n = bots.length;
      if (playerStanding) {
        const playerIdleNow =
          this.matchPhase === 'warmup' ||
          Math.hypot(this.groundVx, this.groundVz) < 0.35;
        for (let i = 0; i < n; i++) {
          const b = bots[i];
          if (!b.alive || b.inPlane || b.freefalling || b.parachuting || b.inVehicleId) continue;
          if (Math.abs(b.y - this.py) > 1.7) continue;
          let dx = this.px - b.x;
          let dz = this.pz - b.z;
          const dSq = dx * dx + dz * dz;
          if (dSq >= minDistSq) continue;
          const d = Math.sqrt(dSq);
          if (d < 0.001) {
            dx = Math.cos(i * 1.7);
            dz = Math.sin(i * 1.7);
          } else {
            dx /= d;
            dz /= d;
          }
          const gap = minDist - d;
          if (playerIdleNow) {
            // Keep stationary / warmup player anchored; push overlapping bot cleanly out
            const bSafe = this.resolveEntityCollisions(b.x - dx * gap, b.z - dz * gap, b.y, 0.54);
            b.x = bSafe.x;
            b.z = bSafe.z;
          } else {
            const push = gap * 0.5;
            const pSafe = this.resolveEntityCollisions(this.px + dx * push, this.pz + dz * push, this.py, 0.56);
            this.px = pSafe.x;
            this.pz = pSafe.z;
            const bSafe = this.resolveEntityCollisions(b.x - dx * push, b.z - dz * push, b.y, 0.54);
            b.x = bSafe.x;
            b.z = bSafe.z;
          }
        }
      }
      this.actorSepAccum += 0.016;
      const runBotVsBot = this.actorSepAccum >= 0.1;
      if (runBotVsBot) {
        this.actorSepAccum = 0;
      }
      if (runBotVsBot) {
        for (let i = 0; i < n; i++) {
          const a = bots[i];
          if (!a.alive || a.inPlane || a.freefalling || a.parachuting || a.inVehicleId) continue;
          for (let j = i + 1; j < n; j++) {
            const b = bots[j];
            if (!b.alive || b.inPlane || b.freefalling || b.parachuting || b.inVehicleId) continue;
            if (Math.abs(a.y - b.y) > 1.7) continue;
            let dx = a.x - b.x;
            let dz = a.z - b.z;
            const dSq = dx * dx + dz * dz;
            if (dSq >= minDistSq) continue;
            const d = Math.sqrt(dSq);
            if (d < 0.001) {
              dx = Math.cos((i + j) * 1.3);
              dz = Math.sin((i + j) * 1.3);
            } else {
              dx /= d;
              dz /= d;
            }
            const push = (minDist - d) * 0.5;
            const aSafe = this.resolveEntityCollisions(a.x + dx * push, a.z + dz * push, a.y, 0.54);
            a.x = aSafe.x;
            a.z = aSafe.z;
            const bSafe = this.resolveEntityCollisions(b.x - dx * push, b.z - dz * push, b.y, 0.54);
            b.x = bSafe.x;
            b.z = bSafe.z;
          }
        }
      }
    } else if (playerStanding) {
      const playerIdleNow =
        this.matchPhase === 'warmup' ||
        Math.hypot(this.groundVx, this.groundVz) < 0.35;
      if (playerIdleNow) return;
      for (let i = 0; i < this.remoteActors.length; i++) {
        const ra = this.remoteActors[i];
        if (!ra.alive || ra.inPlane || ra.freefalling || ra.parachuting || ra.inVehicleId) continue;
        if (Math.abs(ra.y - this.py) > 1.7) continue;
        let dx = this.px - ra.x;
        let dz = this.pz - ra.z;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minDistSq) continue;
        const d = Math.sqrt(dSq);
        if (d < 0.001) {
          dx = Math.cos(i * 1.7);
          dz = Math.sin(i * 1.7);
        } else {
          dx /= d;
          dz /= d;
        }
        const push = minDist - d;
        const pSafe = this.resolveEntityCollisions(this.px + dx * push, this.pz + dz * push, this.py, 0.56);
        this.px = pSafe.x;
        this.pz = pSafe.z;
      }
    }
  }

  private recomputeOfflineAliveAndWin(): void {
    if (this.modeVariant === 'training' || this.modeVariant.startsWith('tdm_')) {
      this.aliveCount = this.offlineBots.filter((b) => b.alive).length + (this.alive ? 1 : 0);
      return;
    }
    if (this.mode !== 'playing' || this.matchEndDispatched) return;
    const livingBots = this.offlineBots.filter((b) => b.alive);
    this.aliveCount = livingBots.length + (this.alive ? 1 : 0);
    const livingTeams = new Set(livingBots.map((b) => b.teamId));
    if (this.alive) livingTeams.add(this.localTeamId);

    // Ensure local player cannot remain knocked forever when no standing teammate is alive
    if (this.alive && this.knocked) {
      const hasStandingMate = livingBots.some((m) => !m.knocked && m.teamId === this.localTeamId);
      if (!hasStandingMate) {
        this.alive = false;
        this.knocked = false;
        this.hp = 0;
      }
    }

    if (this.alive && livingTeams.size <= 1) {
      this.matchEndDispatched = true;
      this.mode = 'ended';
      const res = this.buildMatchEndResult(true, 1, this.localName, false);
      try {
        this.showVictoryPodium(res.winningTeam ?? []);
      } catch (err) {
        console.error('Victory podium skipped:', err);
      }
      this.callbacks.onMatchEnd(res);
      return;
    }

    if (!this.alive) {
      this.matchEndDispatched = true;
      this.mode = 'ended';
      const survivor = livingBots[0];
      const placement = Math.max(2, this.aliveCount + 1);
      this.callbacks.onMatchEnd(
        this.buildMatchEndResult(false, placement, survivor?.name ?? 'Himachal Survivor', false)
      );
      return;
    }

    // Hard Sudden-Death Finale Guarantee: resolve cleanly if 0m storm, max duration, or stalled top-8 endgame
    const noElimSec = Math.max(0, this.matchElapsedSec - this.lastElimElapsedSec);
    const stalledFinale =
      this.matchPhase === 'plane' &&
      this.matchElapsedSec >= PLANE_SEC + 30 &&
      this.aliveCount <= 8 &&
      this.zoneRadius <= 2.5 &&
      noElimSec >= 30;
    if (this.suddenDeathTimerSec >= 10 || this.zeroZoneTimerSec >= 10 || stalledFinale) {
      const candidates = livingBots.map((b) => ({
        teamId: b.teamId,
        name: b.name,
        score:
          (b.knocked ? 0 : 1000) +
          (Number.isFinite(b.hp) ? b.hp : 0) * 2 +
          b.kills * 120 -
          (Number.isFinite(b.x) && Number.isFinite(b.z)
            ? Math.hypot(b.x - this.zoneX, b.z - this.zoneZ)
            : 999),
      }));
      candidates.push({
        teamId: this.localTeamId,
        name: this.localName,
        score:
          (this.knocked ? 0 : 1000) +
          (Number.isFinite(this.hp) ? this.hp : 0) * 2 +
          this.kills * 120 -
          Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ),
      });
      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];
      const won = Boolean(!best || best.teamId === this.localTeamId);
      const placement = won ? 1 : Math.max(2, Math.min(this.aliveCount, livingTeams.size));
      this.matchEndDispatched = true;
      this.mode = 'ended';
      const res = this.buildMatchEndResult(won, placement, best?.name ?? this.localName, false);
      if (won) {
        try {
          this.showVictoryPodium(res.winningTeam ?? []);
        } catch (err) {
          console.error('Victory podium skipped:', err);
        }
      }
      this.callbacks.onMatchEnd(res);
    }
  }

  private updateGrenadesAndEffects(dt: number): void {
    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.fuseSec -= dt;
      g.vel.y -= 18 * dt;
      const nx = g.mesh.position.x + g.vel.x * dt;
      const ny = g.mesh.position.y + g.vel.y * dt;
      const nz = g.mesh.position.z + g.vel.z * dt;
      const floor = this.walkSurfaceHeightAt(nx, nz) + 0.2;
      g.mesh.position.set(nx, Math.max(floor, ny), nz);
      if (ny <= floor) {
        g.vel.y = Math.abs(g.vel.y) * 0.35;
        g.vel.x *= 0.6;
        g.vel.z *= 0.6;
      }
      g.mesh.rotation.x += 6 * dt;
      g.mesh.rotation.z += 4 * dt;

      if (g.fuseSec <= 0 || (g.kind === 'molotov' && ny <= floor)) {
        const ex = g.mesh.position.x;
        const ey = g.mesh.position.y;
        const ez = g.mesh.position.z;
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.activeGrenades.splice(i, 1);

        if (g.kind === 'frag') {
          gameAudio.playExplosion();
          this.cameraShake = Math.max(this.cameraShake, 0.55);
          this.spawnSparks(ex, ey + 0.5, ez, 18);
          this.spawnExplosionEffect(ex, ey, ez, 'frag', 0.52);

          // Apply Frag AOE Damage only after warmup & boarding
          if (this.matchPhase !== 'warmup' && this.matchPhase !== 'boarding') {
            const radius = 10.5;
            if (this.isOffline) {
              for (const bot of this.offlineBots) {
                if (!bot.alive || bot.teamId === this.localTeamId) continue;
                const d = Math.hypot(bot.x - ex, bot.z - ez);
                if (d < radius) {
                  const dmg = Math.round(92 * (1 - d / radius));
                  this.damageOfflineBot(bot, dmg, 'Frag Grenade');
                }
              }
            } else {
              for (const ra of this.remoteActors) {
                if (!ra.alive || ra.teamId === this.localTeamId) continue;
                const d = Math.hypot(ra.x - ex, ra.z - ez);
                if (d < radius) {
                  const dmg = Math.round(92 * (1 - d / radius));
                  this.callbacks.sendWsMessage?.({ type: 'grenade:hit', targetId: ra.id, damage: dmg });
                }
              }
            }
          }
        } else if (g.kind === 'molotov') {
          gameAudio.playMolotov();
          this.spawnSparks(ex, ey + 0.35, ez, 16);
          const poolRadius = 4.6;
          const fireRing = new THREE.Mesh(
            new THREE.CircleGeometry(poolRadius, 24),
            new THREE.MeshBasicMaterial({
              color: 0xf97316,
              transparent: true,
              opacity: 0.55,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          fireRing.rotation.x = -Math.PI / 2;
          const groundY = this.walkSurfaceHeightAt(ex, ez) + 0.08;
          fireRing.position.set(ex, groundY, ez);
          const fireLight = new THREE.PointLight(0xf97316, 2.2, 14, 1.5);
          fireLight.position.set(ex, groundY + 0.9, ez);
          this.scene.add(fireRing, fireLight);
          this.activeFirePools.push({
            x: ex,
            y: groundY,
            z: ez,
            radius: poolRadius,
            lifeSec: 7.5,
            tickAccumSec: 0,
            puffAccumSec: 0,
            ring: fireRing,
            coreLight: fireLight,
          });
        } else {
          gameAudio.playSmoke();
          for (let s = 0; s < 7; s++) {
            const ang = (s / 7) * Math.PI * 2 + Math.random() * 0.5;
            const r = s === 0 ? 0.2 : 1.3 + Math.random() * 1.4;
            this.spawnDustPuff(
              ex + Math.cos(ang) * r,
              ey + 1.15 + Math.random() * 0.9,
              ez + Math.sin(ang) * r,
              5.4 + Math.random() * 1.8,
              11.5,
              0.72,
              0xd8e2ec,
              Math.cos(ang) * 0.25,
              0.12,
              Math.sin(ang) * 0.25
            );
          }
        }
      }
    }

    // Update active Molotov fire pools (flame plumes + DoT burn damage)
    for (let i = this.activeFirePools.length - 1; i >= 0; i--) {
      const fp = this.activeFirePools[i];
      fp.lifeSec -= dt;
      if (fp.lifeSec <= 0) {
        this.scene.remove(fp.ring, fp.coreLight);
        fp.ring.geometry.dispose();
        (fp.ring.material as THREE.Material).dispose();
        this.activeFirePools.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, fp.lifeSec / 1.4);
      (fp.ring.material as THREE.MeshBasicMaterial).opacity =
        (0.46 + Math.sin(this.elapsedSec * 15 + i) * 0.12) * fade;
      fp.coreLight.intensity = (1.8 + Math.sin(this.elapsedSec * 22 + i) * 0.5) * fade;
      fp.puffAccumSec += dt;
      if (fp.puffAccumSec >= 0.11) {
        fp.puffAccumSec = 0;
        const a = Math.random() * Math.PI * 2;
        const rad = Math.random() * fp.radius * 0.82;
        this.spawnDustPuff(
          fp.x + Math.cos(a) * rad,
          fp.y + 0.35,
          fp.z + Math.sin(a) * rad,
          1.3 + Math.random() * 0.8,
          0.75,
          0.62 * fade,
          Math.random() > 0.4 ? 0xf97316 : 0xfacc15,
          0,
          2.2,
          0
        );
      }
      if (this.matchPhase !== 'warmup' && this.matchPhase !== 'boarding') {
        fp.tickAccumSec += dt;
        if (fp.tickAccumSec >= 0.45) {
          fp.tickAccumSec = 0;
          if (this.isOffline) {
            for (const bot of this.offlineBots) {
              if (!bot.alive || bot.teamId === this.localTeamId) continue;
              if (Math.hypot(bot.x - fp.x, bot.z - fp.z) <= fp.radius) {
                this.damageOfflineBot(bot, 14, 'Molotov');
              }
            }
          } else {
            for (const ra of this.remoteActors) {
              if (!ra.alive || ra.teamId === this.localTeamId) continue;
              if (Math.hypot(ra.x - fp.x, ra.z - fp.z) <= fp.radius) {
                this.callbacks.sendWsMessage?.({ type: 'grenade:hit', targetId: ra.id, damage: 14 });
              }
            }
          }
        }
      }
    }

    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.life -= dt;
      const p = Math.max(0, Math.min(1, 1 - fx.life / fx.maxLife));
      const coreScale =
        (fx.kind === 'artillery' ? 4.2 : 2.8) * (1 + p * (fx.kind === 'artillery' ? 2.4 : 1.9));
      fx.core.scale.set(coreScale, coreScale, 1);
      (fx.core.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.96 * (1 - p));
      const ringScale = 1 + p * (fx.kind === 'artillery' ? 14 : 9.5);
      fx.shockwave.scale.set(ringScale, ringScale, 1);
      (fx.shockwave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.82 * (1 - p));

      if (fx.life <= 0) {
        this.disposeGroupResources(fx.group);
        this.activeEffects.splice(i, 1);
      }
    }

    for (const sc of this.shellCasings) {
      if (!sc.active) continue;
      sc.life -= dt;
      sc.vy -= 18 * dt;
      sc.mesh.position.x += sc.vx * dt;
      sc.mesh.position.y += sc.vy * dt;
      sc.mesh.position.z += sc.vz * dt;
      sc.mesh.rotation.x += sc.rx * dt;
      sc.mesh.rotation.z += sc.rz * dt;
      if (sc.mesh.position.y <= sc.floorY) {
        sc.mesh.position.y = sc.floorY;
        sc.vy = Math.abs(sc.vy) * 0.34;
        sc.vx *= 0.62;
        sc.vz *= 0.62;
      }
      if (sc.life <= 0) {
        sc.active = false;
        sc.mesh.visible = false;
      }
    }

    if (this.mode === 'playing' && this.deathBoxCoords.size > 0) {
      this.deathBoxSmokeAccum += dt;
      if (this.deathBoxSmokeAccum >= 0.28) {
        this.deathBoxSmokeAccum = 0;
        let emitted = 0;
        for (const c of this.deathBoxCoords.values()) {
          if (Math.hypot(c.x - this.px, c.z - this.pz) > 55) continue;
          this.spawnDustPuff(
            c.x + 0.26 + (Math.random() - 0.5) * 0.14,
            c.y + 0.85,
            c.z + 0.14 + (Math.random() - 0.5) * 0.14,
            0.95,
            1.65,
            0.48,
            0x34d399,
            (Math.random() - 0.5) * 0.2,
            1.35,
            (Math.random() - 0.5) * 0.2
          );
          emitted++;
          if (emitted >= 3) break;
        }
      }
    }
  }

  private updateSnowAndWildlife(dt: number): void {
    const cond = this.liveWeather.condition;
    const isRaining = cond === 'rain' || cond === 'storm';
    const isSnowWeather = cond === 'snow';
    const snowAllowed = this.settings.snowEnabled;
    const snowActive =
      !isRaining &&
      (isSnowWeather || (snowAllowed && (this.camera.position.z < 10 || this.mode === 'title')));
    this.snowPoints.visible = snowActive;
    if (snowActive) {
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const arr = this.snowPositions;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= (isSnowWeather ? 8.5 : 6.5) * dt;
        arr[i] += Math.sin(this.elapsedSec + i) * 1.2 * dt;
        if (arr[i + 1] < cy - 18 || Math.abs(arr[i] - cx) > 48 || Math.abs(arr[i + 2] - cz) > 48) {
          arr[i] = cx + (Math.random() - 0.5) * 86;
          arr[i + 1] = cy + 16 + Math.random() * 18;
          arr[i + 2] = cz + (Math.random() - 0.5) * 86;
        }
      }
      this.snowPoints.geometry.attributes.position.needsUpdate = true;
    }

    if (this.rainLines) {
      const rainActive = isRaining && !this.inPlane;
      this.rainLines.visible = rainActive;
      if (rainActive) {
        const cx = this.camera.position.x;
        const cy = this.camera.position.y;
        const cz = this.camera.position.z;
        const arr = this.rainPositions;
        const fallSpeed = cond === 'storm' ? 29 : 23;
        const windDrift = Math.min(6, Math.max(1.2, this.liveWeather.windKmh * 0.14));
        for (let i = 0; i < arr.length; i += 6) {
          arr[i] -= windDrift * dt;
          arr[i + 1] -= fallSpeed * dt;
          arr[i + 2] -= windDrift * 0.4 * dt;
          arr[i + 3] = arr[i] - windDrift * 0.045;
          arr[i + 4] = arr[i + 1] - 1.15;
          arr[i + 5] = arr[i + 2] - windDrift * 0.018;
          if (arr[i + 1] < cy - 12 || Math.abs(arr[i] - cx) > 35 || Math.abs(arr[i + 2] - cz) > 35) {
            const nx = cx + (Math.random() - 0.5) * 66;
            const ny = cy + 12 + Math.random() * 20;
            const nz = cz + (Math.random() - 0.5) * 66;
            arr[i] = nx;
            arr[i + 1] = ny;
            arr[i + 2] = nz;
            arr[i + 3] = nx - windDrift * 0.045;
            arr[i + 4] = ny - 1.15;
            arr[i + 5] = nz - windDrift * 0.018;
          }
        }
        this.rainLines.geometry.attributes.position.needsUpdate = true;
      }
    }

    if (this.skyWindLines) {
      const windActive = this.mode === 'playing' && this.freefalling;
      this.skyWindLines.visible = windActive;
      if (windActive) {
        const cx = this.camera.position.x;
        const cy = this.camera.position.y;
        const cz = this.camera.position.z;
        const arr = this.skyWindPositions;
        const streakLen = 2.6 + this.freefallDiveFactor * 3.8;
        const speedUp = 44 + this.freefallDiveFactor * 32;
        for (let i = 0; i < arr.length; i += 6) {
          arr[i + 1] += speedUp * dt;
          arr[i + 4] = arr[i + 1] - streakLen;
          if (arr[i + 1] > cy + 12 || Math.abs(arr[i] - cx) > 16 || Math.abs(arr[i + 2] - cz) > 16) {
            const nx = cx + (Math.random() - 0.5) * 22;
            const ny = cy - 9 - Math.random() * 8;
            const nz = cz + (Math.random() - 0.5) * 22;
            arr[i] = nx;
            arr[i + 1] = ny;
            arr[i + 2] = nz;
            arr[i + 3] = nx;
            arr[i + 4] = ny - streakLen;
            arr[i + 5] = nz;
          }
        }
        this.skyWindLines.geometry.attributes.position.needsUpdate = true;
      }
    }

    if (this.mode === 'title') return;
    this.animalAccum += dt;
    if (this.animalAccum < 0.066) return;
    const stepDt = this.animalAccum;
    this.animalAccum = 0;

    for (const a of this.animals) {
      const adx = a.homeX - this.px;
      const adz = a.homeZ - this.pz;
      if (adx * adx + adz * adz > 155 * 155) {
        if (a.root.visible) a.root.visible = false;
        continue;
      }
      if (!a.root.visible) a.root.visible = true;
      a.angle += (a.kind === 'eagle' ? 0.35 : 0.22) * stepDt;
      const rad = a.kind === 'eagle' ? 28 : 14;
      const nx = a.homeX + Math.cos(a.angle) * rad;
      const nz = a.homeZ + Math.sin(a.angle) * rad;
      const ny = a.kind === 'eagle' ? groundHeightAt(nx, nz) + 34 : surfaceHeightAt(nx, nz);
      a.root.position.set(nx, ny, nz);
      a.root.rotation.y = -a.angle;

      if (a.kind === 'eagle') {
        const flap = Math.sin(this.elapsedSec * 7 + a.homeX) * 0.42;
        a.limbs[0].rotation.z = flap;
        a.limbs[1].rotation.z = -flap;
      } else {
        const stride = Math.sin(this.elapsedSec * 6 + a.homeX) * 0.4;
        for (let l = 0; l < a.limbs.length; l++) {
          a.limbs[l].rotation.x = l % 2 === 0 ? stride : -stride;
        }
      }
    }
  }

  private updateDoorsAnimation(dt: number): void {
    for (const door of this.doors) {
      const targetYaw = door.open ? door.openYaw : door.closedYaw;
      if (Math.abs(targetYaw - door.currentYaw) < 0.001) {
        if (door.currentYaw !== targetYaw) {
          door.currentYaw = targetYaw;
          door.pivot.rotation.y = targetYaw;
        }
        continue;
      }
      door.currentYaw = THREE.MathUtils.damp(door.currentYaw, targetYaw, 10, dt);
      door.pivot.rotation.y = door.currentYaw;
    }
  }

  private spawnDeathCollapseGhost(actor: RemoteActorState): void {
    if (actor.inPlane || actor.inVehicleId) return;
    let slot = this.dyingGhosts.find((g) => !g.active);
    if (!slot) {
      if (this.dyingGhosts.length < 6) {
        const rig = createOperatorRig(actor.skinId, actor.creatureId, this.textures, false);
        this.scene.add(rig.root);
        slot = { id: actor.id, rig, glbBot: null, progress: 0, holdSec: 1.85, active: true };
        this.dyingGhosts.push(slot);
      } else {
        slot = this.dyingGhosts.reduce((a, b) => (a.progress > b.progress ? a : b));
      }
    }
    slot.id = actor.id;
    slot.progress = 0;
    slot.holdSec = 1.85;
    slot.active = true;
    const groundY = this.walkSurfaceHeightAt(actor.x, actor.z, actor.y);
    slot.rig.setAppearance(actor.skinId, actor.creatureId, actor.equippedSkins);
    slot.rig.setGearLevels(actor.vestLevel ?? 0, actor.helmetLevel ?? 0, 0, false);
    slot.rig.setParachuteOpen(false);
    slot.rig.setKnockState(false);
    slot.rig.setPosture('stand');
    slot.rig.setDeadState?.(true, 0);
    slot.rig.root.position.set(actor.x, groundY, actor.z);
    slot.rig.root.rotation.y = actor.yaw;
    slot.rig.root.visible = true;

    const targetCreature: CreatureId = actor.creatureId ?? 'commando';
    const targetOutfit = actor.equippedSkins?.outfit ?? '';
    if (
      hasCachedSampleGltfTemplate() &&
      !shouldUseBuiltinRealisticRig(targetCreature, actor.equippedSkins?.xsuit)
    ) {
      if (!slot.glbBot || slot.glbCreatureId !== targetCreature || slot.glbOutfitSkin !== targetOutfit) {
        if (slot.glbBot) {
          slot.rig.root.remove(slot.glbBot.root);
          slot.glbBot.dispose();
        }
        slot.glbBot = new GlbBotAnimator(false, targetCreature, actor.equippedSkins, this.textures);
        slot.glbCreatureId = targetCreature;
        slot.glbOutfitSkin = targetOutfit;
        slot.rig.root.add(slot.glbBot.root);
      }
      slot.glbBot.setAppearance(targetCreature, actor.equippedSkins, actor.weapon, actor.vestLevel ?? 0, actor.helmetLevel ?? 0, 0);
      slot.glbBot.root.visible = true;
      slot.rig.setProceduralBodyVisible?.(false);
    } else {
      if (slot.glbBot) slot.glbBot.root.visible = false;
      slot.rig.setProceduralBodyVisible?.(true);
    }
  }

  private updateDynamicRigPool(dt: number): void {
    const sourceActors = this.isOffline ? this.offlineBots : this.remoteActors;
    this._nearestSortBuf.length = 0;
    this._aliveIdsNow.clear();
    this._activeGunfireIds.clear();
    for (let g = 0; g < this.gunfirePings.length; g++) {
      const gp = this.gunfirePings[g];
      if (gp.expiresAt - this.elapsedSec > 1.2) {
        this._activeGunfireIds.add(gp.id);
      }
    }
    this._rigFrameCounter = (this._rigFrameCounter + 1) & 0xffff;
    this.camera.updateMatrixWorld();
    this._frustumMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._camFrustum.setFromProjectionMatrix(this._frustumMat);

    let nextMateNum = 2;
    for (const existingSlotNum of this._teammateSlotMap.values()) {
      if (existingSlotNum >= nextMateNum) nextMateNum = existingSlotNum + 1;
    }

    let sortIdx = 0;
    for (let i = 0; i < sourceActors.length; i++) {
      const a = sourceActors[i];
      if (a.id === this.localPlayerId) continue;
      if (a.alive) {
        this._aliveIdsNow.add(a.id);
        if (a.teamId === this.localTeamId && !this._teammateSlotMap.has(a.id)) {
          const assignedNum = ((nextMateNum - 2) % 3) + 2;
          this._teammateSlotMap.set(a.id, assignedNum);
          nextMateNum++;
        }
        const prevSnap = this.lastAliveMap.get(a.id);
        if (prevSnap) {
          Object.assign(prevSnap, a);
        } else {
          this.lastAliveMap.set(a.id, { ...a });
        }
        const dx = a.x - this.px;
        const dz = a.z - this.pz;
        let entry = this._nearestSortPool[sortIdx];
        if (!entry) {
          entry = { actor: a, distSq: 0 };
          this._nearestSortPool[sortIdx] = entry;
        }
        entry.actor = a;
        entry.distSq = dx * dx + dz * dz;
        this._nearestSortBuf.push(entry);
        sortIdx++;
      }
    }

    for (const [prevId, prevActor] of this.lastAliveMap.entries()) {
      if (!this._aliveIdsNow.has(prevId)) {
        this.lastAliveMap.delete(prevId);
        const dx = prevActor.x - this.px;
        const dz = prevActor.z - this.pz;
        if (!prevActor.inPlane && dx * dx + dz * dz <= 95 * 95) {
          this.spawnDeathCollapseGhost(prevActor);
        }
      }
    }

    for (const g of this.dyingGhosts) {
      if (!g.active) continue;
      if (g.progress < 1) {
        g.progress = Math.min(1, g.progress + dt / 0.85);
      } else {
        g.holdSec -= dt;
        if (g.holdSec <= 0) {
          g.active = false;
          g.rig.root.visible = false;
          continue;
        }
      }
      g.rig.setDeadState?.(true, g.progress);
      if (g.glbBot && g.glbBot.root.visible) {
        g.glbBot.update(dt, {
          speedNorm: 0,
          knocked: false,
          dead: true,
          deathProgress: g.progress,
          posture: 'stand',
          parachuting: false,
          peekLean: 0,
          timeSec: this.elapsedSec,
        });
      }
    }

    this._nearestSortBuf.sort((a, b) => a.distSq - b.distSq);
    const tier = this.settings.graphics?.tier ?? (this.settings.quality === 'lite' ? 'smooth' : this.settings.quality === 'balanced' ? 'balanced' : 'hd');
    const isLiteRig = this.settings.quality === 'lite' || tier === 'smooth' || this.isSoftwareGl;
    const rigCap = this.isMobileDevice
      ? isLiteRig
        ? 8
        : tier === 'balanced'
        ? 10
        : 14
      : isLiteRig
      ? 10
      : tier === 'balanced'
      ? 14
      : Math.min(18, MAX_ACTIVE_RIGS);
    const glbBotCap = rigCap;
    const maxVisDist = this.aliveCount <= 12 ? 380 : this.isMobileDevice ? 165 : 220;
    const maxVisDistSq = maxVisDist * maxVisDist;
    const glbDistSqMax = maxVisDistSq;
    const hasGlbTemplate = glbBotCap > 0 && hasCachedSampleGltfTemplate();
    const limit = Math.min(rigCap, this._nearestSortBuf.length);
    this._activeRigIdsNow.clear();
    for (let i = 0; i < limit; i++) {
      if (this._nearestSortBuf[i].distSq > maxVisDistSq) break;
      this._activeRigIdsNow.add(this._nearestSortBuf[i].actor.id);
    }

    for (const slot of this.rigPool) {
      if (slot.assignedActorId && !this._activeRigIdsNow.has(slot.assignedActorId)) {
        this._rigByActorId.delete(slot.assignedActorId);
        slot.assignedActorId = null;
        slot.rig.root.visible = false;
      }
    }

    let glbSpawnBudget = 4;
    let glbUsed = 0;
    for (let i = 0; i < limit; i++) {
      const sortEntry = this._nearestSortBuf[i];
      const distSq = sortEntry.distSq;
      if (distSq > maxVisDistSq) break;
      const actor = sortEntry.actor;
      let slot = this._rigByActorId.get(actor.id);
      if (!slot) {
        slot = this.rigPool.find((s) => !s.assignedActorId);
        if (!slot && this.rigPool.length < rigCap) {
          const rig = createOperatorRig(actor.skinId, actor.creatureId, this.textures, false);
          rig.root.visible = false;
          this.scene.add(rig.root);
          slot = {
            rig,
            assignedActorId: null,
            curX: actor.x,
            curY: actor.y,
            curZ: actor.z,
            curYaw: actor.yaw,
          };
          this.rigPool.push(slot);
        }
        if (!slot) continue;
        slot.assignedActorId = actor.id;
        this._rigByActorId.set(actor.id, slot);
        slot.curX = actor.x;
        slot.curY = actor.y;
        slot.curZ = actor.z;
        slot.curYaw = actor.yaw;
        slot.lastParachute = undefined;
        slot.lastFreefall = undefined;
        slot.lastKnock = undefined;
        slot.lastPosture = undefined;
        slot.lastPeek = undefined;
        slot.lastTeamKey = undefined;
        slot.animAccum = 0;
        slot.rig.setDeadState?.(false);
        slot.rig.setAppearance(actor.skinId, actor.creatureId, actor.equippedSkins);
        slot.rig.setWeaponVisual(actor.weapon);
      }

      const isActorFreefalling = Boolean(actor.freefalling);
      if (actor.inVehicleId || actor.inPlane) {
        slot.rig.root.visible = false;
        continue;
      }

      const prevX = slot.curX;
      const prevZ = slot.curZ;
      slot.curX = THREE.MathUtils.damp(slot.curX, actor.x, 12, dt);
      slot.curY = THREE.MathUtils.damp(slot.curY, actor.y, 12, dt);
      slot.curZ = THREE.MathUtils.damp(slot.curZ, actor.z, 12, dt);
      const mdx = slot.curX - prevX;
      const mdz = slot.curZ - prevZ;
      const movedSq = mdx * mdx + mdz * mdz;
      if (!isActorFreefalling && !actor.parachuting && distSq < 34 * 34 && movedSq > 0.000016) {
        const safeVis = this.resolveEntityCollisions(slot.curX, slot.curZ, slot.curY, 0.52);
        slot.curX = safeVis.x;
        slot.curZ = safeVis.z;
        const surfY = this.walkSurfaceHeightAt(slot.curX, slot.curZ, actor.y);
        slot.curY = Number.isFinite(surfY)
          ? Math.abs(surfY - actor.y) < 1.6
            ? THREE.MathUtils.damp(slot.curY, surfY, 16, dt)
            : actor.y
          : actor.y;
      }
      if (!Number.isFinite(slot.curX) || !Number.isFinite(slot.curY) || !Number.isFinite(slot.curZ)) {
        slot.curX = actor.x;
        slot.curY = actor.y;
        slot.curZ = actor.z;
      }
      slot.rig.root.position.set(slot.curX, slot.curY, slot.curZ);
      slot.rig.root.rotation.y = actor.yaw;

      // Frustum-cull & skip animation updates for bots safely behind the camera
      const inFrustum =
        distSq <= 16 * 16 ||
        actor.parachuting ||
        this._camFrustum.containsPoint(this._frustumPt.set(slot.curX, slot.curY + 1.0, slot.curZ));
      if (!inFrustum && distSq > 22 * 22) {
        slot.rig.root.visible = false;
        continue;
      }
      slot.rig.root.visible = true;

      slot.rig.setGearLevels(actor.vestLevel ?? 0, actor.helmetLevel ?? 0, 0, false);
      const chuteChanged = slot.lastParachute !== actor.parachuting;
      if (chuteChanged) {
        slot.lastParachute = actor.parachuting;
        slot.rig.setParachuteOpen(actor.parachuting);
      }
      if (slot.lastFreefall !== isActorFreefalling || chuteChanged) {
        slot.lastFreefall = isActorFreefalling;
        slot.rig.setSkydivingState(isActorFreefalling, actor.parachuting);
      }
      if (isActorFreefalling || actor.parachuting) {
        slot.rig.setSkydivingMotion?.(isActorFreefalling ? 0.55 : 0, 0, actor.parachuting ? 1 : 0);
      }
      if (slot.lastKnock !== actor.knocked) {
        slot.lastKnock = actor.knocked;
        slot.rig.setKnockState(actor.knocked);
      }
      const nextPosture = actor.posture ?? 'stand';
      if (slot.lastPosture !== nextPosture) {
        slot.lastPosture = nextPosture;
        slot.rig.setPosture(nextPosture);
      }
      if (slot.lastPeek !== actor.peekLean) {
        slot.lastPeek = actor.peekLean;
        slot.rig.setPeekLean(actor.peekLean);
      }
      const isMate = actor.teamId === this.localTeamId;
      const squadNum = isMate ? (this._teammateSlotMap.get(actor.id) ?? 2) : 1;
      const teamKey = (isMate ? 16 : 0) | (actor.knocked ? 8 : 0) | squadNum;
      if (slot.lastTeamKey !== teamKey) {
        slot.lastTeamKey = teamKey;
        slot.rig.setTeamMarker(isMate, actor.knocked, squadNum);
      }

      // Distance-based animation throttling: full rate <38m, half 38-85m, third >85m
      const animStep = distSq > 85 * 85 ? 3 : distSq > 38 * 38 ? 2 : 1;
      slot.animAccum = (slot.animAccum ?? 0) + dt;
      const shouldAnimate = animStep === 1 || (this._rigFrameCounter + i) % animStep === 0;
      const animDt = slot.animAccum;

      const moveDist = Math.sqrt(movedSq);
      const speedNorm =
        isActorFreefalling || actor.parachuting
          ? 0
          : actor.knocked
          ? Math.min(0.45, (moveDist / Math.max(dt, 0.001)) * 0.14)
          : Math.min(1, (moveDist / Math.max(dt, 0.001)) / 6.5);

      const targetCreature: CreatureId = actor.creatureId ?? 'commando';
      const targetOutfit = actor.equippedSkins?.outfit ?? '';
      const useGlbBot =
        hasGlbTemplate &&
        glbUsed < glbBotCap &&
        distSq < glbDistSqMax &&
        !shouldUseBuiltinRealisticRig(targetCreature, actor.equippedSkins?.xsuit);
      if (useGlbBot) glbUsed++;
      const needsGlbBuild =
        useGlbBot &&
        (!slot.glbBot || slot.glbCreatureId !== targetCreature || slot.glbOutfitSkin !== targetOutfit);
      if (needsGlbBuild && glbSpawnBudget > 0) {
        glbSpawnBudget -= 1;
        if (slot.glbBot) {
          slot.rig.root.remove(slot.glbBot.root);
          slot.glbBot.dispose();
        }
        const isLiteBot = isLiteRig || this.isMobileDevice;
        slot.glbBot = new GlbBotAnimator(
          !isLiteBot && this.settings.shadowsEnabled,
          targetCreature,
          actor.equippedSkins,
          this.textures
        );
        slot.glbCreatureId = targetCreature;
        slot.glbOutfitSkin = targetOutfit;
        slot.lastGlbAppKey = '';
        slot.rig.root.add(slot.glbBot.root);
      }
      if (!shouldAnimate) continue;
      slot.animAccum = 0;

      if (slot.glbBot && useGlbBot && slot.glbCreatureId === targetCreature && slot.glbOutfitSkin === targetOutfit) {
        slot.rig.setProceduralBodyVisible?.(false);
        const appKey = `${targetCreature}|${targetOutfit}|${actor.weapon}|${actor.vestLevel ?? 0}|${actor.helmetLevel ?? 0}|${isMate ? 1 : 0}`;
        if (slot.lastGlbAppKey !== appKey) {
          slot.lastGlbAppKey = appKey;
          slot.glbBot.setAppearance(
            targetCreature,
            actor.equippedSkins,
            actor.weapon,
            actor.vestLevel ?? 0,
            actor.helmetLevel ?? 0,
            isMate ? 1 : 0
          );
        }
        slot.glbBot.root.visible = true;
        slot.glbBot.update(animDt, {
          speedNorm,
          knocked: actor.knocked,
          posture: nextPosture,
          freefalling: isActorFreefalling,
          parachuting: actor.parachuting,
          diveFactor: isActorFreefalling ? 0.55 : 0,
          steerBank: 0,
          peekLean: actor.peekLean,
          isShooting: this._activeGunfireIds.has(actor.id),
          activeEmote: actor.activeEmote ?? null,
          timeSec: this.elapsedSec,
        });
      } else {
        slot.rig.setProceduralBodyVisible?.(true);
        if (slot.glbBot) slot.glbBot.root.visible = false;
        slot.rig.animateStride(speedNorm > 0.05 ? speedNorm : actor.knocked ? 0.35 : 0.1, this.elapsedSec);
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsedSec += dt;
    this.updateWeatherAtmosphere(dt);
    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      (this.skyDomeMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = this.elapsedSec;
    }
    if (this.distantMountainMesh) {
      const mtnRadius = this.camera.far * 0.82;
      const baseY = Math.max(0, (this.camera.position.y - 10) * 0.35);
      this.distantMountainMesh.position.set(
        this.camera.position.x,
        baseY + mtnRadius * 0.27,
        this.camera.position.z
      );
    }
    this.updateSnowAndWildlife(dt);
    this.updateDoorsAnimation(dt);
    this.updateGrenadesAndEffects(dt);

    if (this.mode === 'title') {
      if (this.lobbyStage === 'lobby' && this.lobbyShowcaseGroup) {
        const pedX = this.lobbyShowcaseGroup.position.x;
        const pedY = this.lobbyShowcaseGroup.position.y + 0.095;
        const pedZ = this.lobbyShowcaseGroup.position.z;
        const cs = this.lobbyCamState;
        const inGaragePreview = Boolean(this.lobbyGarageRig?.root.visible) || this.lobbyStageMode === 'garage';
        const inHangarPreview = this.lobbyStageMode === 'hangar' && Boolean(this.lobbyInspectModel);
        const isForge = this.lobbyStageMode === 'xsuit_forge';
        const showHero = !inGaragePreview && !inHangarPreview;
        if (this.lobbyEnv) {
          this.lobbyEnv.update(dt, this.elapsedSec);
          if (this.lobbyEnv.usesOpaqueBackdrop()) {
            if (this.snowPoints) this.snowPoints.visible = false;
            if (this.rainLines) this.rainLines.visible = false;
            if (this.skyWindLines) this.skyWindLines.visible = false;
          }
        }
        // Butter-smooth damped turntable rotation in lobby
        this.lobbyYaw += (this.lobbyYawTarget - this.lobbyYaw) * Math.min(1, dt * 8.5);
        if (this.lobbyParkedVehicleRig && this.lobbyParkedVehicleRig.root.visible) {
          this.lobbyParkedVehicleRig.updateVisuals({
            speed: 0,
            steerAngle: 0.14,
            dt,
            headlightsOn: this.lobbyCarHeadlightsOn,
            braking: false,
            hpRatio: 1,
            tyres: [true, true, true, true],
            inWater: false,
            isFlying: false,
            timeSec: this.elapsedSec,
          });
        }
        if (inGaragePreview && this.lobbyGarageRig) {
          this.lobbyGarageRig.root.rotation.y = Math.PI + this.lobbyYaw + 0.42;
        }
        if (inHangarPreview && this.lobbyInspectModel) {
          this.lobbyInspectModel.group.rotation.y =
            (this.lobbyInspectModel.initialYaw ?? 0.35) + this.lobbyYaw + this.elapsedSec * 0.25;
          this.lobbyInspectModel.update?.(dt, this.elapsedSec);
        }
        this.localRig.root.visible = showHero;
        this.localRig.gunGroup.visible = showHero && !isForge && !this.lobbyDisplayFlags.hideWeapon;
        this.localRig.setTeamMarker(false, false, 1);
        this.localRig.root.position.set(pedX, pedY, pedZ);
        this.localRig.root.rotation.y = Math.PI + this.lobbyYaw + cs.spinOffset;
        this.localRig.root.scale.setScalar(cs.heroScale);
        this.localRig.setProceduralBodyVisible?.(showHero && !this.glbController?.hasActiveModel());
        if (this.activeEmote) {
          this.emoteElapsedSec += dt;
          this.emoteRemainSec -= dt;
          if (this.emoteRemainSec <= 0) {
            this.activeEmote = null;
            this.emoteRemainSec = 0;
            this.localRig.setEmote?.(null);
            this.emitHudNow();
          } else {
            this.localRig.setEmote?.(this.activeEmote, this.emoteElapsedSec);
          }
        } else {
          this.localRig.setEmote?.(null);
        }
        this.localRig.animateStride(0, this.elapsedSec);
        this.glbController?.update(dt, {
          speedNorm: 0,
          isShooting: false,
          posture: 'stand',
          knocked: false,
          parachuting: false,
          freefalling: false,
          swimming: false,
          seated: false,
          peekLean: 0,
          lobbyStance: true,
          timeSec: this.elapsedSec,
          activeEmote: this.activeEmote,
          emotePhaseSec: this.emoteElapsedSec,
          drawDrop: this.weaponSpringState.drawDrop,
          drawTilt: this.weaponSpringState.drawTilt + this.weaponSpringState.inspectTilt,
          recoilZ: this.weaponSpringState.recoilZ,
          recoilPitch: this.weaponSpringState.recoilPitch,
        });
        if (!this.activeEmote && Math.abs(this.weaponSpringState.inspectTilt) > 0.001) {
          this.localRig.gunGroup.rotation.x += this.weaponSpringState.inspectTilt;
        }
        if (this.lobbyXSuitVfx) {
          const showVfx = showHero && (isForge || this.elapsedSec < this.lobbyXSuitVfxBurstUntil);
          this.lobbyXSuitVfx.group.visible = showVfx;
          if (showVfx) {
            this.lobbyXSuitVfx.group.rotation.y = this.lobbyYaw * 0.25;
            this.lobbyXSuitVfx.update(dt, this.elapsedSec);
          }
        }
        this.sunLight.position.set(
          pedX + this.skyDirVec.x * 75,
          pedY + Math.max(40, this.skyDirVec.y * 95),
          pedZ + this.skyDirVec.z * 75
        );
        this.sunLight.target.position.set(pedX, pedY, pedZ);
        this.sunLight.target.updateMatrixWorld();
        if (this.lobbyPetRig) {
          this.lobbyPetRig.root.visible =
            showHero && !isForge && !this.lobbyDisplayFlags.hidePet;
          if (this.lobbyPetRig.root.visible) {
            // Screen-right of hero (-X = screen right when camera looks -Z -> +Z)
            const petOffX = -0.78;
            const petOffZ = 0.28;
            const sinL = Math.sin(this.lobbyYaw * 0.35);
            const cosL = Math.cos(this.lobbyYaw * 0.35);
            this.lobbyPetRig.root.position.set(
              pedX + petOffX * cosL - petOffZ * sinL,
              pedY + cs.petJumpY,
              pedZ + petOffX * sinL + petOffZ * cosL
            );
            this.lobbyPetRig.root.rotation.y = Math.PI + this.lobbyYaw * 0.35 - 0.36;
            this.lobbyPetRig.root.scale.setScalar(cs.petScale);
            const petReacting = this.elapsedSec < this.lobbyPetAnimUntil;
            this.lobbyPetRig.animate(
              this.elapsedSec,
              petReacting ? this.lobbyPetAction : 'idle',
              petReacting ? 1 : 0
            );
          }
        }
        const mateOffsets: Array<[number, number, number]> = [
          [-1.32, 0.45, 0.14],
          [1.48, 0.55, -0.14],
          [-2.25, 1.05, 0.26],
        ];
        const sinM = Math.sin(this.lobbyYaw);
        const cosM = Math.cos(this.lobbyYaw);
        for (let mIdx = 0; mIdx < this.lobbyPartySlots.length; mIdx++) {
          const slot = this.lobbyPartySlots[mIdx];
          slot.rig.root.visible = showHero && !isForge && this.lobbyDrawerOffset <= 0.01;
          if (!slot.rig.root.visible) continue;
          const [ox, oz, yawAdj] = mateOffsets[mIdx % mateOffsets.length];
          slot.rig.root.position.set(
            pedX + ox * cosM - oz * sinM,
            pedY,
            pedZ + ox * sinM + oz * cosM
          );
          slot.rig.root.rotation.y = Math.PI + this.lobbyYaw + yawAdj;
          if (slot.activeEmote) {
            slot.emoteElapsedSec += dt;
            slot.emoteRemainSec -= dt;
            if (slot.emoteRemainSec <= 0) {
              slot.activeEmote = null;
              slot.emoteRemainSec = 0;
              slot.rig.setEmote?.(null);
            } else {
              slot.rig.setEmote?.(slot.activeEmote, slot.emoteElapsedSec);
            }
          }
          slot.rig.animateStride(0, this.elapsedSec + mIdx * 0.7);
          slot.glbBot?.update(dt, {
            speedNorm: 0,
            isShooting: false,
            posture: 'stand',
            knocked: false,
            parachuting: false,
            freefalling: false,
            peekLean: 0,
            lobbyStance: true,
            timeSec: this.elapsedSec + mIdx * 0.7,
            activeEmote: slot.activeEmote,
            emotePhaseSec: slot.emoteElapsedSec,
          });
        }
        if (this.lobbyAuraRing && this.lobbyAuraRing.visible && this.lobbyAuraMat) {
          this.lobbyAuraMat.opacity = 0.22 + Math.sin(this.elapsedSec * 2.4) * 0.06;
        }
        if (this.lobbyAuraOrbs) {
          this.lobbyAuraOrbs.visible = false;
        }
        if (this.lobbyRimLight) {
          this.lobbyRimLight.intensity = cs.rimIntensity;
        }
        if (this.lobbyCampFireLight) {
          this.lobbyCampFireLight.intensity =
            1.45 + Math.sin(this.elapsedSec * 14.5) * 0.28 + Math.cos(this.elapsedSec * 23.0) * 0.16;
        }
        if (this.lobbyGoldEdgeMat) {
          this.lobbyGoldEdgeMat.emissiveIntensity = cs.goldEmissive;
        }
        const domW = Math.max(1, this.renderer.domElement.width);
        const domH = Math.max(1, this.renderer.domElement.height);
        const wantOffset = Math.abs(this.lobbyDrawerOffset) > 0.001;
        const offsetKey = wantOffset
          ? `${domW}x${domH}:${this.lobbyDrawerOffset.toFixed(3)}:${cs.fov.toFixed(1)}`
          : '';
        if (Math.abs(this.camera.fov - cs.fov) > 0.05) {
          this.camera.fov = cs.fov;
          if (!wantOffset) {
            this.camera.updateProjectionMatrix();
          }
        }
        if (offsetKey !== this.lastViewOffsetKey) {
          if (wantOffset) {
            this.camera.setViewOffset(domW, domH, domW * this.lobbyDrawerOffset, 0, domW, domH);
          } else {
            this.camera.clearViewOffset();
          }
          this.camera.updateProjectionMatrix();
          this.lastViewOffsetKey = offsetKey;
        }
        const plateTex = this.lobbyEnv?.getBackdropTexture() ?? null;
        if (plateTex && this.scene.background === plateTex) {
          const img = plateTex.image as { width?: number; height?: number } | undefined;
          const imgW = img?.width ?? 16;
          const imgH = img?.height ?? 9;
          if (imgW > 0 && imgH > 0) {
            const viewAspect = domW / domH;
            const imgAspect = imgW / imgH;
            const zoom = wantOffset && (inGaragePreview || isForge) ? 1.18 : 1.04;
            let repX = 1 / zoom;
            let repY = 1 / zoom;
            if (viewAspect > imgAspect) {
              repY = (imgAspect / viewAspect) / zoom;
            } else {
              repX = (viewAspect / imgAspect) / zoom;
            }
            const maxOffX = Math.max(0, 1 - repX);
            const maxOffY = Math.max(0, 1 - repY);
            const shiftScale = inGaragePreview ? 0.62 : isForge ? 0.48 : 0.28;
            const offX = THREE.MathUtils.clamp(
              maxOffX * 0.5 + this.lobbyDrawerOffset * shiftScale,
              0,
              maxOffX,
            );
            // Slightly bias lower (0.34 in WebGL bottom-up V) so terrace floor stays anchored under hero feet
            const offY = maxOffY * 0.34;
            if (
              Math.abs(plateTex.repeat.x - repX) > 0.0005 ||
              Math.abs(plateTex.repeat.y - repY) > 0.0005 ||
              Math.abs(plateTex.offset.x - offX) > 0.0005 ||
              Math.abs(plateTex.offset.y - offY) > 0.0005
            ) {
              plateTex.repeat.set(repX, repY);
              plateTex.offset.set(offX, offY);
            }
          }
        }
        const effDist = cs.dist / Math.max(0.6, this.lobbyZoomFactor);
        const camBreathX = Math.sin(this.elapsedSec * 0.55) * 0.022;
        const camBreathY = Math.cos(this.elapsedSec * 0.72) * 0.014;
        this.camera.position.set(
          pedX + cs.camXOff + cs.parallaxX + camBreathX,
          pedY + cs.height + cs.parallaxY + camBreathY,
          pedZ - effDist
        );
        this.camera.lookAt(pedX + cs.lookXOff, pedY + cs.lookYOff, pedZ);
        return;
      }
      this.clearLobbyViewOffset();
      if (this.localRig) this.localRig.root.visible = false;
      if (this.lobbyPetRig) this.lobbyPetRig.root.visible = false;
      for (const slot of this.lobbyPartySlots) {
        slot.rig.root.visible = false;
      }
      if (this.lobbyShowcaseGroup) this.lobbyShowcaseGroup.visible = false;
      const t = this.elapsedSec * 0.14;
      const camX = 115 + Math.cos(t) * 95;
      const camZ = -95 + Math.sin(t) * 95;
      const camY = Math.max(44, groundHeightAt(camX, camZ) + 22);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(168, 26, -152);
      return;
    }

    if (this.textures?.waterNormal) {
      this.textures.waterNormal.offset.set(this.elapsedSec * 0.016, -this.elapsedSec * 0.011);
    }
    const wMat = this.waterMesh?.material as THREE.MeshStandardMaterial | undefined;
    if (wMat?.userData?.uWaterTime) {
      wMat.userData.uWaterTime.value = this.elapsedSec;
    }

    if (this.cargoPlaneGroup.visible) {
      for (const prop of this.cargoPropellers) {
        prop.rotation.z += dt * 36;
      }
    }

    if (this.mode === 'ended' && this.victoryActive && this.victoryPodiumGroup) {
      const { x: vx, y: vy, z: vz } = this.victoryAnchor;
      const orbit = Math.sin(this.elapsedSec * 0.45) * 0.34;
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(vx + Math.sin(orbit) * 6.8, vy + 3.1, vz + Math.cos(orbit) * 6.8);
      this.camera.lookAt(vx, vy + 1.85, vz - 0.8);
      this.localRig.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
      this.localRig.animateStride(0, this.elapsedSec);
      this.glbController?.update(dt, {
        speedNorm: 0,
        isShooting: false,
        posture: 'stand',
        knocked: false,
        parachuting: false,
        freefalling: false,
        swimming: false,
        seated: false,
        peekLean: 0,
        lobbyStance: false,
        timeSec: this.elapsedSec,
        activeEmote: 'victory_dance',
        emotePhaseSec: this.elapsedSec,
      });
      for (const slot of this.rigPool) {
        if (slot.rig.root.visible && slot.glbBot) {
          slot.rig.setProceduralBodyVisible?.(false);
          slot.glbBot.root.visible = true;
          slot.glbBot.update(dt, {
            speedNorm: 0,
            knocked: false,
            posture: 'stand',
            parachuting: false,
            peekLean: 0,
            activeEmote: 'victory_dance',
            timeSec: this.elapsedSec,
          });
        }
      }
      if (this.inGamePetRig) {
        this.inGamePetRig.animate(this.elapsedSec, this.localPet === 'parrot' ? 'dance' : 'jump', 0.4);
      }
      if (this.victoryStatueGroup) {
        this.victoryStatueGroup.rotation.y = Math.sin(this.elapsedSec * 0.8) * 0.14;
      }
      return;
    }

    if (this.mode === 'ended' && !this.victoryActive && !this.alive && this.localRig) {
      this.localDeathProgress = Math.min(1, this.localDeathProgress + dt / 0.85);
      this.localRig.root.visible = !this.activeVehicleId && !this.inPlane;
      this.localRig.setTeamMarker(false, false, 1);
      this.localRig.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
      this.localRig.setDeadState?.(true, this.localDeathProgress);
      this.glbController?.update(dt, {
        speedNorm: 0,
        isShooting: false,
        posture: 'stand',
        knocked: false,
        dead: true,
        deathProgress: this.localDeathProgress,
        parachuting: false,
        freefalling: false,
        swimming: false,
        seated: false,
        peekLean: 0,
        lobbyStance: false,
        timeSec: this.elapsedSec,
      });
      this.updateDynamicRigPool(dt);
      return;
    }

    if (this.mode !== 'playing') return;

    if (this.hitstopSec > 0) {
      this.hitstopSec -= dt;
      return;
    }

    // 45s Warmup -> 10s Stair-Lift Runway Boarding & C-130J Takeoff -> Plane Flight across Himachal
    if (this.isOffline) {
      if (this.matchPhase === 'warmup') {
        this.phaseTimerSec = Math.max(0, this.phaseTimerSec - dt);
        if (this.phaseTimerSec <= 0) {
          this.matchPhase = 'boarding';
          this.phaseTimerSec = BOARDING_SEC;
          this.lastBoardingAudioStage = 'boarding';
          const runwayY = Math.max(AIRSTRIP_ELEVATION, this.walkSurfaceHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
          this.planeX = AIRSTRIP_CENTER_X;
          this.planeZ = AIRSTRIP_PLANE_Z;
          this.planeY = runwayY + 2.05;
          this.planeRenderX = AIRSTRIP_CENTER_X;
          this.planeRenderZ = AIRSTRIP_PLANE_Z;
          this.cargoPlaneGroup.visible = true;
          this.cargoPlaneGroup.position.set(AIRSTRIP_CENTER_X, this.planeY, AIRSTRIP_PLANE_Z);
          this.cargoPlaneGroup.rotation.set(0, 0, 0);
          this.setCargoPlaneRampOpen?.(true);
          if (this.boardingStairRig) {
            this.boardingStairRig.visible = true;
            this.boardingStairRig.position.set(AIRSTRIP_CENTER_X, runwayY, AIRSTRIP_PLANE_Z - 8.1);
          }
          this.activeVehicleId = null;
          this.scoped = false;
          this.autoSprinting = false;
          this.groundVx = 0;
          this.groundVz = 0;
          this.posture = 'stand';
          this.localRig.setPosture('stand');
          this.px = AIRSTRIP_CENTER_X;
          this.pz = AIRSTRIP_PLANE_Z - 13.2;
          this.py = this.walkSurfaceHeightAt(this.px, this.pz);
          this.visualPy = this.py;
          this.yaw = Math.PI;
          let queueIdx = 0;
          for (const b of this.offlineBots) {
            if (!b.alive) continue;
            if (queueIdx < 8) {
              const lane = AIRSTRIP_CENTER_X + (queueIdx % 2 === 0 ? -0.45 : 0.45);
              const qz = AIRSTRIP_PLANE_Z - 14.0 - Math.floor(queueIdx / 2) * 1.45;
              b.x = lane;
              b.z = qz;
              b.y = this.walkSurfaceHeightAt(lane, qz);
              b.yaw = 0;
              b.inPlane = false;
              queueIdx++;
            } else {
              b.inPlane = true;
              b.x = AIRSTRIP_CENTER_X;
              b.y = this.planeY;
              b.z = AIRSTRIP_PLANE_Z;
            }
          }
          gameAudio.playPilotAnnouncement('boarding');
        }
      } else if (this.matchPhase === 'boarding') {
        this.phaseTimerSec = Math.max(0, this.phaseTimerSec - dt);
        const runwayY = Math.max(AIRSTRIP_ELEVATION, this.walkSurfaceHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
        const bProg = THREE.MathUtils.clamp(1 - this.phaseTimerSec / BOARDING_SEC, 0, 1);

        // Animate Stair-Lift Escalator steps moving upward onto rear cargo ramp
        for (const tread of this.boardingStairTreads) {
          const ph = ((Number(tread.userData.phaseIdx) || 0) + this.elapsedSec * 0.42) % 1;
          tread.position.set(0, 0.16 + ph * 1.15, -5.2 + ph * 5.15);
        }

        if (bProg < 0.50) {
          const boardT = THREE.MathUtils.clamp(bProg / 0.46, 0, 1);
          this.cargoPlaneGroup.visible = true;
          this.cargoPlaneGroup.position.set(AIRSTRIP_CENTER_X, runwayY + 2.05, AIRSTRIP_PLANE_Z);
          this.cargoPlaneGroup.rotation.set(0, 0, 0);
          this.setCargoPlaneRampOpen?.(true);
          if (this.boardingStairRig) {
            this.boardingStairRig.visible = true;
            this.boardingStairRig.position.set(AIRSTRIP_CENTER_X, runwayY, AIRSTRIP_PLANE_Z - 8.1);
          }
          this.planeX = AIRSTRIP_CENTER_X;
          this.planeY = runwayY + 2.05;
          this.planeZ = AIRSTRIP_PLANE_Z;
          this.planeRenderX = AIRSTRIP_CENTER_X;
          this.planeRenderZ = AIRSTRIP_PLANE_Z;

          // Local warrior climbs illuminated Stair-Lift into C-130J cargo hold
          const rampTopZ = AIRSTRIP_PLANE_Z - 8.1;
          const boardStartZ = AIRSTRIP_PLANE_Z - 13.2;
          this.px = AIRSTRIP_CENTER_X;
          this.pz = THREE.MathUtils.lerp(boardStartZ, AIRSTRIP_PLANE_Z - 7.2, boardT);
          this.py =
            this.pz <= rampTopZ
              ? runwayY + 0.15 + THREE.MathUtils.clamp((this.pz - boardStartZ) / 5.1, 0, 1) * 1.15
              : runwayY + 1.3;
          this.visualPy = this.py;
          this.yaw = Math.PI;
          const insideCargo = boardT >= 0.96;
          this.inPlane = insideCargo;

          // Bots queued behind step onto Stair-Lift smoothly
          for (let bi = 0; bi < this.offlineBots.length; bi++) {
            const b = this.offlineBots[bi];
            if (!b.alive || b.inPlane) continue;
            b.z = Math.min(AIRSTRIP_PLANE_Z - 7.1, b.z + dt * 2.4);
            b.yaw = 0;
            if (b.z <= boardStartZ) {
              b.y = this.walkSurfaceHeightAt(b.x, b.z);
            } else if (b.z <= rampTopZ) {
              b.y = runwayY + 0.15 + THREE.MathUtils.clamp((b.z - boardStartZ) / 5.1, 0, 1) * 1.15;
            } else {
              b.inPlane = true;
              b.y = this.planeY;
            }
          }
        } else {
          // Phase B (Last 5.0s): Stair-lift retracts, ramp closes, pilot announces takeoff, 3.1s tarmac roll then smooth liftoff!
          if (this.lastBoardingAudioStage !== 'takeoff') {
            this.lastBoardingAudioStage = 'takeoff';
            gameAudio.playPilotAnnouncement('takeoff');
            gameAudio.playPlaneTakeoffAndEngine();
          }
          if (this.boardingStairRig) this.boardingStairRig.visible = false;
          this.setCargoPlaneRampOpen?.(false);
          this.inPlane = true;
          for (const b of this.offlineBots) {
            if (b.alive) b.inPlane = true;
          }
          const runT = THREE.MathUtils.clamp((bProg - 0.50) / 0.50, 0, 1);
          const climbT = Math.max(0, (runT - 0.62) / 0.38);
          this.planeX = AIRSTRIP_CENTER_X;
          this.planeZ = AIRSTRIP_PLANE_Z + runT * runT * (AIRSTRIP_END_Z - AIRSTRIP_PLANE_Z + 2);
          this.planeY = runwayY + 2.05 + Math.pow(climbT, 1.7) * 32;
          this.planePitch = -Math.sin(Math.min(1, climbT * 1.15) * Math.PI * 0.5) * 0.24;
          this.planeRoll = 0;
          this.planeRenderX = this.planeX;
          this.planeRenderZ = this.planeZ;
          this.cargoPlaneGroup.visible = true;
          this.cargoPlaneGroup.position.set(this.planeRenderX, this.planeY, this.planeZ);
          this.cargoPlaneGroup.rotation.set(this.planePitch, 0, 0);
          if (runT < 0.66 && Math.random() < dt * 18) {
            this.spawnDustPuff(
              AIRSTRIP_CENTER_X + (Math.random() - 0.5) * 3.6,
              runwayY + 0.35,
              this.planeZ - 2.4,
              2.4,
              0.7,
              0.38,
              0xcbd5e1,
              0,
              0.9,
              -2.6
            );
          }
        }

        if (this.phaseTimerSec <= 0) {
          this.matchPhase = 'plane';
          this.phaseTimerSec = PLANE_SEC;
          this.planeProgress = 0;
          this.inPlane = true;
          this.autoSprinting = false;
          this.groundVx = 0;
          this.groundVz = 0;
          this.planeEnteredAtSec = this.elapsedSec;
          this.heldKeys.delete('Space');
          this.freefalling = false;
          this.parachuting = false;
          this.activeVehicleId = null;
          this.posture = 'stand';
          this.scoped = false;
          this.localRig.setPosture('stand');
          this.localRig.root.visible = false;
          this.cargoPlaneGroup.visible = true;
          if (this.boardingStairRig) this.boardingStairRig.visible = false;
          this.setCargoPlaneRampOpen?.(false);
          const initTr = evaluatePlaneTransform(this.planeRouteSpec, 0);
          this.planeX = initTr.x;
          this.planeY = initTr.y;
          this.planeZ = initTr.z;
          this.planePitch = initTr.pitch;
          this.planeRoll = initTr.roll;
          this.planeApproachFactor = initTr.approachFactor;
          this.planeRenderX = initTr.x;
          this.planeRenderZ = initTr.z;
          this.px = initTr.x;
          this.py = initTr.y;
          this.pz = initTr.z;
          this.yaw = initTr.yaw;
          this.planeContrailAccum = 0;
          this.cargoPlaneGroup.position.set(this.planeRenderX, this.planeY, this.planeRenderZ);
          this.cargoPlaneGroup.rotation.set(this.planePitch, initTr.yaw, this.planeRoll);
          for (const b of this.offlineBots) {
            if (!b.alive) continue;
            b.inPlane = true;
            b.freefalling = false;
            b.parachuting = false;
            b.x = initTr.x;
            b.y = initTr.y;
            b.z = initTr.z;
          }
          this.playersInPlane = 1 + this.offlineBots.filter((b) => b.alive && b.inPlane).length;
          this.lastBoardingAudioStage = 'jump_zone';
          gameAudio.playPilotAnnouncement('jump_zone', getDistrictAt(this.planeStartX, this.planeStartZ));
        }
      } else if (this.matchPhase === 'plane') {
        this.planeProgress = Math.min(1, this.planeProgress + dt / PLANE_SEC);
        this.phaseTimerSec = Math.max(0, (1 - this.planeProgress) * PLANE_SEC);
        const tr = evaluatePlaneTransform(this.planeRouteSpec, this.planeProgress);
        this.planeX = tr.x;
        this.planeY = tr.y;
        this.planeZ = tr.z;
        this.planePitch = tr.pitch;
        this.planeRoll = tr.roll;
        this.planeApproachFactor = tr.approachFactor;
        this.planeRenderX = tr.x;
        this.planeRenderZ = tr.z;
        this.cargoPlaneGroup.visible = this.planeProgress < 1;
        this.cargoPlaneGroup.position.set(this.planeRenderX, this.planeY, this.planeRenderZ);
        this.cargoPlaneGroup.rotation.set(
          this.planePitch,
          tr.yaw,
          this.planeRoll + Math.sin(this.elapsedSec * 0.6) * 0.022
        );

        for (const b of this.offlineBots) {
          if (!b.alive || !b.inPlane) continue;
          if (this.planeProgress >= b.botJumpProgress || this.planeProgress >= 0.995) {
            b.inPlane = false;
            const autoDeployEnd = this.planeProgress >= 0.995;
            b.freefalling = !autoDeployEnd;
            b.parachuting = autoDeployEnd;
            b.x = THREE.MathUtils.clamp(this.planeX + (Math.random() - 0.5) * 8, -252, 252);
            b.y = this.planeY - 4;
            b.z = THREE.MathUtils.clamp(this.planeZ + (Math.random() - 0.5) * 8, -252, 252);
            const dz = HIMACHAL_DROP_ZONES.find((d) => d.id === b.district) ?? HIMACHAL_DROP_ZONES[0];
            b.targetX = dz.x + (Math.random() - 0.5) * 48;
            b.targetZ = dz.z + (Math.random() - 0.5) * 48;
          } else {
            b.x = this.planeX;
            b.y = this.planeY;
            b.z = this.planeZ;
          }
        }

        if (this.inPlane && this.planeProgress >= 0.995) {
          this.jumpFromPlane(true);
          this.openParachute();
        }
        this.playersInPlane =
          (this.inPlane ? 1 : 0) + this.offlineBots.filter((b) => b.alive && b.inPlane).length;
      }
    } else {
      if (this.matchPhase === 'boarding') {
        this.phaseTimerSec = Math.max(0, this.phaseTimerSec - dt);
        const runwayY = Math.max(AIRSTRIP_ELEVATION, this.walkSurfaceHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
        const bProg = THREE.MathUtils.clamp(1 - this.phaseTimerSec / BOARDING_SEC, 0, 1);
        for (const tread of this.boardingStairTreads) {
          const ph = ((Number(tread.userData.phaseIdx) || 0) + this.elapsedSec * 0.42) % 1;
          tread.position.set(0, 0.16 + ph * 1.15, -5.2 + ph * 5.15);
        }
        if (bProg < 0.50) {
          const boardT = THREE.MathUtils.clamp(bProg / 0.46, 0, 1);
          this.cargoPlaneGroup.visible = true;
          this.cargoPlaneGroup.position.set(AIRSTRIP_CENTER_X, runwayY + 2.05, AIRSTRIP_PLANE_Z);
          this.cargoPlaneGroup.rotation.set(0, 0, 0);
          this.setCargoPlaneRampOpen?.(true);
          if (this.boardingStairRig) {
            this.boardingStairRig.visible = true;
            this.boardingStairRig.position.set(AIRSTRIP_CENTER_X, runwayY, AIRSTRIP_PLANE_Z - 8.1);
          }
          this.planeX = AIRSTRIP_CENTER_X;
          this.planeY = runwayY + 2.05;
          this.planeZ = AIRSTRIP_PLANE_Z;
          this.planePitch = 0;
          this.planeRoll = 0;
          this.planeRenderX = AIRSTRIP_CENTER_X;
          this.planeRenderZ = AIRSTRIP_PLANE_Z;
          const rampTopZ = AIRSTRIP_PLANE_Z - 8.1;
          const boardStartZ = AIRSTRIP_PLANE_Z - 13.2;
          this.px = AIRSTRIP_CENTER_X;
          this.pz = THREE.MathUtils.lerp(boardStartZ, AIRSTRIP_PLANE_Z - 7.2, boardT);
          this.py =
            this.pz <= rampTopZ
              ? runwayY + 0.15 + THREE.MathUtils.clamp((this.pz - boardStartZ) / 5.1, 0, 1) * 1.15
              : runwayY + 1.3;
          this.visualPy = this.py;
          this.yaw = Math.PI;
          this.inPlane = boardT >= 0.96;
        } else {
          if (this.lastBoardingAudioStage !== 'takeoff') {
            this.lastBoardingAudioStage = 'takeoff';
            gameAudio.playPilotAnnouncement('takeoff');
            gameAudio.playPlaneTakeoffAndEngine();
          }
          if (this.boardingStairRig) this.boardingStairRig.visible = false;
          this.setCargoPlaneRampOpen?.(false);
          this.inPlane = true;
          const runT = THREE.MathUtils.clamp((bProg - 0.50) / 0.50, 0, 1);
          const climbT = Math.max(0, (runT - 0.62) / 0.38);
          this.planeX = AIRSTRIP_CENTER_X;
          this.planeZ = AIRSTRIP_PLANE_Z + runT * runT * (AIRSTRIP_END_Z - AIRSTRIP_PLANE_Z + 2);
          this.planeY = runwayY + 2.05 + Math.pow(climbT, 1.7) * 32;
          this.planePitch = -Math.sin(Math.min(1, climbT * 1.15) * Math.PI * 0.5) * 0.24;
          this.planeRoll = 0;
          this.planeRenderX = this.planeX;
          this.planeRenderZ = this.planeZ;
          this.cargoPlaneGroup.visible = true;
          this.cargoPlaneGroup.position.set(this.planeRenderX, this.planeY, this.planeRenderZ);
          this.cargoPlaneGroup.rotation.set(this.planePitch, 0, 0);
          if (runT < 0.66 && Math.random() < dt * 14) {
            this.spawnDustPuff(
              AIRSTRIP_CENTER_X + (Math.random() - 0.5) * 3.6,
              runwayY + 0.35,
              this.planeZ - 2.4,
              2.4,
              0.7,
              0.38,
              0xcbd5e1,
              0,
              0.9,
              -2.6
            );
          }
        }
      } else {
        if (this.matchPhase === 'plane' && this.planeProgress < 1) {
          this.planeProgress = Math.min(1, this.planeProgress + dt / PLANE_SEC);
          this.phaseTimerSec = Math.max(0, (1 - this.planeProgress) * PLANE_SEC);
          const tr = evaluatePlaneTransform(this.planeRouteSpec, this.planeProgress);
          this.planeX = tr.x;
          this.planeY = tr.y;
          this.planeZ = tr.z;
          this.planePitch = tr.pitch;
          this.planeRoll = tr.roll;
          this.planeApproachFactor = tr.approachFactor;
          this.planeRenderX = THREE.MathUtils.damp(this.planeRenderX, this.planeX, 14, dt);
          this.planeRenderZ = THREE.MathUtils.damp(this.planeRenderZ, this.planeZ, 14, dt);
          this.cargoPlaneGroup.visible = this.planeProgress < 1;
          if (this.cargoPlaneGroup.visible) {
            this.cargoPlaneGroup.position.set(this.planeRenderX, this.planeY, this.planeRenderZ);
            this.cargoPlaneGroup.rotation.set(
              this.planePitch,
              tr.yaw,
              this.planeRoll + Math.sin(this.elapsedSec * 0.6) * 0.022
            );
          }
        } else {
          this.cargoPlaneGroup.visible = false;
        }
      }
    }
    if (this.cargoPlaneGroup.visible) {
      let planeDoorOpen = false;
      let planeRampOpen = false;
      let planeGearDeploy = 0;
      let planeWheelSpin = 0;

      if (this.matchPhase === 'boarding') {
        const bProg = THREE.MathUtils.clamp(1 - this.phaseTimerSec / BOARDING_SEC, 0, 1);
        if (bProg < 0.48) {
          planeDoorOpen = true;
          planeRampOpen = true;
          planeGearDeploy = 1;
        } else {
          const runT = THREE.MathUtils.clamp((bProg - 0.50) / 0.50, 0, 1);
          const climbT = Math.max(0, (runT - 0.62) / 0.38);
          planeDoorOpen = false;
          planeRampOpen = false;
          planeGearDeploy = climbT < 0.08 ? 1 : 0;
          planeWheelSpin = runT >= 0 && runT < 0.65 ? dt * (8 + runT * 28) : 0;
        }
      } else if (this.matchPhase === 'plane') {
        planeDoorOpen = false;
        planeRampOpen = this.planeProgress * PLANE_SEC >= PLANE_JUMP_LOCK_SEC;
        planeGearDeploy = 0;
      }
      this.updateCargoPlaneKinematics?.(dt, planeDoorOpen, planeRampOpen, planeGearDeploy, planeWheelSpin);
    }

    if (this.cargoPlaneGroup.visible) {
      this.planeContrailAccum += dt;
      const emitContrail =
        this.matchPhase === 'plane' ||
        (this.matchPhase === 'boarding' && this.planeY > AIRSTRIP_ELEVATION + 10);
      if (this.planeContrailAccum >= 0.14 && emitContrail) {
        this.planeContrailAccum = 0;
        const activeYaw = this.matchPhase === 'boarding' ? 0 : this.cargoPlaneGroup.rotation.y;
        const wingCos = Math.cos(activeYaw);
        const wingSin = Math.sin(activeYaw);
        const tailX = this.planeRenderX - wingSin * 3.8;
        const tailZ = this.planeRenderZ - wingCos * 3.8;
        this.spawnDustPuff(tailX + wingCos * 4.4, this.planeY - 0.1, tailZ - wingSin * 4.4, 2.2, 2.2, 0.34, 0xf1f5f9, 0, -0.1, 0);
        this.spawnDustPuff(tailX - wingCos * 4.4, this.planeY - 0.1, tailZ + wingSin * 4.4, 2.2, 2.2, 0.34, 0xf1f5f9, 0, -0.1, 0);
      }
    }

    this.fireCooldownMs = Math.max(0, this.fireCooldownMs - dt * 1000);
    if (this.reloadTimerMs > 0) {
      this.reloadTimerMs -= dt * 1000;
      if (this.reloadTimerMs <= 0) {
        const needed = this.getEffectiveMagSize(this.weapon) - this.mags[this.weapon];
        const take = Math.min(needed, this.reserveAmmo);
        this.mags[this.weapon] += take;
        this.reserveAmmo -= take;
      }
    }
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarkerState = 'none';
    }
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.muzzleFlash.visible = !this.inPlane;
      if (!this.glbController?.getMuzzleWorldPosition(this.muzzleFlash.position)) {
        this.localRig.muzzlePoint.getWorldPosition(this.muzzleFlash.position);
      }
      this.muzzleFlash.rotation.z += dt * 42;
      const scM = 0.85 + Math.random() * 0.45;
      this.muzzleFlash.scale.setScalar(scM);
      if (this.muzzlePointLight) {
        this.muzzlePointLight.position.copy(this.muzzleFlash.position);
        this.muzzlePointLight.intensity = this.inPlane ? 0 : 1.8;
      }
    } else {
      this.muzzleFlash.visible = false;
      if (this.muzzlePointLight) this.muzzlePointLight.intensity = 0;
    }

    // Input axes (manual keyboard or touch joystick strictly overrides & cancels stale auto-sprint)
    let forward =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    let strafe =
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);

    if (forward < 0 || this.inPlane || this.matchPhase === 'boarding' || this.knocked) {
      this.autoSprinting = false;
    }

    if (Math.abs(this.mobileMoveX) > 0.08 || Math.abs(this.mobileMoveZ) > 0.08) {
      strafe = this.mobileMoveX;
      forward = -this.mobileMoveZ;
    } else if (this.autoSprinting && forward === 0 && strafe === 0) {
      forward = 1;
    }

    if (this.matchPhase === 'warmup' && Math.hypot(forward, strafe) < 0.08) {
      this.landingRollVx = 0;
      this.landingRollVz = 0;
    }

    // Stationary-only tactical peek: running/sliding/airborne/swimming immediately cancels peek lean
    const inputLen = Math.hypot(forward, strafe);
    if (
      inputLen > 0.08 ||
      this.slideTimerSec > 0 ||
      this.inPlane ||
      this.freefalling ||
      this.parachuting ||
      this.knocked ||
      this.activeVehicleId ||
      this.isSwimming
    ) {
      this.targetPeekLean = 0;
    }
    this.peekLean = THREE.MathUtils.damp(this.peekLean, this.targetPeekLean, 16, dt);
    this.localRig.setPeekLean(this.peekLean);

    // Expire markers older than 18s
    if (this.markers.length > 0) {
      const nowMs = Date.now();
      this.markers = this.markers.filter((m) => nowMs - m.createdAt < 18000);
    }

    // Animate training dummies if in training mode
    if (this.modeVariant === 'training') {
      for (const td of this.trainingDummies) {
        if (td.moving) {
          const mx = td.homeX + Math.sin(this.elapsedSec * 1.4 + td.phase) * 5.2;
          td.group.position.x = mx;
          td.group.position.y = this.walkSurfaceHeightAt(mx, td.baseZ);
        }
      }
    }

    // TDM Respawn countdowns
    if (this.modeVariant.startsWith('tdm_')) {
      if (this.tdmRespawnSec > 0) {
        this.tdmRespawnSec = Math.max(0, this.tdmRespawnSec - dt);
        if (this.tdmRespawnSec <= 0) {
          this.alive = true;
          this.knocked = false;
          this.hp = 100;
          this.armor = 55;
          this.px = this.tdmArenaCenter.x - 18 + (Math.random() - 0.5) * 6;
          this.pz = this.tdmArenaCenter.z + (Math.random() - 0.5) * 10;
          this.py = this.walkSurfaceHeightAt(this.px, this.pz);
          this.yaw = -Math.PI / 2;
          this.localRig.root.visible = this.perspective === 'tpp';
          this.localDeathProgress = 0;
          this.localRig.setDeadState?.(false);
          this.localRig.setKnockState(false);
        }
      }
      for (let i = this.tdmRespawnQueue.length - 1; i >= 0; i--) {
        const entry = this.tdmRespawnQueue[i];
        entry.timerSec -= dt;
        if (entry.timerSec <= 0) {
          const isBlue = entry.bot.teamId === this.localTeamId;
          entry.bot.alive = true;
          entry.bot.knocked = false;
          entry.bot.hp = 100;
          entry.bot.armor = 75;
          entry.bot.vestLevel = 2;
          entry.bot.helmetLevel = 2;
          entry.bot.helmetHp = 75;
          entry.bot.x = this.tdmArenaCenter.x + (isBlue ? -18 : 18);
          entry.bot.z = this.tdmArenaCenter.z + (Math.random() - 0.5) * 14;
          entry.bot.y = this.walkSurfaceHeightAt(entry.bot.x, entry.bot.z);
          this.tdmRespawnQueue.splice(i, 1);
        }
      }
    }

    // Continuously use medkits if low HP & setting enabled
    if (
      this.settings.advanced.continuouslyUseBandage &&
      !this.inPlane &&
      !this.knocked &&
      this.alive &&
      this.hp < 70 &&
      this.medkits > 0
    ) {
      this.continuousHealAccum += dt;
      if (this.continuousHealAccum >= 4.2) {
        this.continuousHealAccum = 0;
        this.triggerMedkit();
      }
    } else {
      this.continuousHealAccum = 0;
    }

    if (this.matchPhase === 'boarding') {
        const bProg = THREE.MathUtils.clamp(1 - this.phaseTimerSec / BOARDING_SEC, 0, 1);
      const boardingVisible = !this.inPlane && bProg < 0.48;
      this.localRig.root.visible = boardingVisible;
      this.localRig.setTeamMarker(boardingVisible, false, 1);
      if (boardingVisible) {
        this.localRig.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
        this.localRig.setSkydivingState(false, false);
        this.localRig.setPosture('stand');
        this.localRig.setJumpState?.(false, 0, 0);
        this.localRig.root.position.set(this.px, this.visualPy, this.pz);
        this.localRig.root.rotation.y = this.yaw + Math.PI;
        this.localRig.animateStride(0.72, this.elapsedSec);
        this.glbController?.update(dt, {
          speedNorm: 0.72,
          isShooting: false,
          posture: 'stand',
          knocked: false,
          parachuting: false,
          freefalling: false,
          swimming: false,
          seated: false,
          peekLean: 0,
          lobbyStance: false,
          timeSec: this.elapsedSec,
          activeEmote: null,
          emotePhaseSec: 0,
          airborne: false,
          landingImpact: 0,
        });
      }
    } else if (this.inPlane) {
      this.px = this.planeX;
      this.py = this.planeY;
      this.pz = this.planeZ;
      this.localRig.root.visible = false;
    } else if (this.activeVehicleId && !this.knocked) {
      const topSpeed = this.boostHeld ? 31 : 24;
      const accel = forward * (this.boostHeld ? 38 : 28);
      this.vehicleSpeed = THREE.MathUtils.clamp(this.vehicleSpeed + accel * dt, -10, topSpeed);
      if (Math.abs(forward) < 0.05) {
        this.vehicleSpeed *= Math.pow(0.2, dt);
      }
      if (Math.abs(this.vehicleSpeed) > 0.4) {
        this.yaw -= strafe * (this.vehicleSpeed > 0 ? 1 : -1) * 1.85 * dt;
      }
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const moveX = -sinY * this.vehicleSpeed * dt;
      const moveZ = -cosY * this.vehicleSpeed * dt;
      const nx = this.px + moveX;
      const nz = this.pz + moveZ;
      const res = this.moveWithCollisions(this.px, this.pz, moveX, moveZ, this.py, 1.65);
      if (Math.hypot(res.x - nx, res.z - nz) > 0.08) {
        this.vehicleSpeed *= 0.4;
      }
      this.px = res.x;
      this.pz = res.z;
      this.py = this.walkSurfaceHeightAt(this.px, this.pz, this.py);

      const veh = this.vehicleMeshes.get(this.activeVehicleId);
      if (veh) {
        veh.state.x = this.px;
        veh.state.y = this.py;
        veh.state.z = this.pz;
        veh.state.yaw = this.yaw + Math.PI;
        veh.rig.root.position.set(this.px, this.py, this.pz);
        veh.rig.root.rotation.y = this.yaw + Math.PI;
        veh.rig.updateVisuals({
          speed: this.vehicleSpeed,
          steerAngle: -strafe * 0.45,
          dt,
          headlightsOn: veh.state.headlightsOn,
          braking: Math.abs(forward) < 0.05 || forward < 0,
          hpRatio: veh.state.maxHp > 0 ? veh.state.hp / veh.state.maxHp : 1,
          tyres: veh.state.tyres,
          inWater: this.py <= WATER_LEVEL + 0.35,
          isFlying: Boolean(
            VEHICLE_SPEC_MAP[veh.state.kind]?.flyingCapable &&
              this.py > this.walkSurfaceHeightAt(this.px, this.pz) + 1.5
          ),
          timeSec: this.elapsedSec,
        });
      }

      // Tick cooldowns & apply Vehicle Ramming Damage when speed > 4.2
      for (const [cid, rem] of this.vehicleHitCooldowns.entries()) {
        if (rem - dt <= 0) this.vehicleHitCooldowns.delete(cid);
        else this.vehicleHitCooldowns.set(cid, rem - dt);
      }
      if (
        Math.abs(this.vehicleSpeed) > 4.2 &&
        (this.modeVariant === 'training' || this.matchPhase !== 'warmup')
      ) {
        const hitDmg = Math.round(44 + Math.abs(this.vehicleSpeed) * 3.2);
        if (this.isOffline) {
          for (const bot of this.offlineBots) {
            if (!bot.alive || bot.inPlane || bot.freefalling || bot.parachuting || bot.teamId === this.localTeamId) continue;
            if (this.vehicleHitCooldowns.has(bot.id)) continue;
            if (Math.hypot(bot.x - this.px, bot.z - this.pz) < 2.45) {
              this.vehicleHitCooldowns.set(bot.id, 0.7);
              this.hitmarkerState = 'body';
              this.hitmarkerTimer = 0.25;
              gameAudio.playHitmarker(false);
              this.triggerHaptic(45, 'vehicle');
              this.damageOfflineBot(bot, hitDmg, 'Vehicle Impact', false, true);
            }
          }
        } else {
          for (const ra of this.remoteActors) {
            if (!ra.alive || ra.inPlane || ra.freefalling || ra.parachuting || ra.inVehicleId || ra.teamId === this.localTeamId) continue;
            if (this.vehicleHitCooldowns.has(ra.id)) continue;
            if (Math.hypot(ra.x - this.px, ra.z - this.pz) < 2.45) {
              this.vehicleHitCooldowns.set(ra.id, 0.7);
              this.hitmarkerState = 'body';
              this.hitmarkerTimer = 0.25;
              gameAudio.playHitmarker(false);
              this.triggerHaptic(45, 'vehicle');
              this.callbacks.sendWsMessage?.({ type: 'vehicle:hit', targetId: ra.id, damage: hitDmg });
            }
          }
        }
      }
    } else if (!this.tdmRespawnSec) {
      if (this.slideTimerSec > 0) {
        this.slideTimerSec = Math.max(0, this.slideTimerSec - dt);
        forward = 1;
        if (this.slideTimerSec <= 0 && this.posture === 'crouch') {
          this.posture = 'stand';
          this.localRig.setPosture('stand');
        }
      }
      const len = Math.hypot(forward, strafe);
      if (len > 1) {
        forward /= len;
        strafe /= len;
      }
      const forwardAutoRun = forward > 0.36 && len > 0.42;
      const sprintThresh = 0.55 + (1 - this.settings.advanced.sprintSensitivity / 100) * 0.4;
      const sprinting =
        (this.heldKeys.has('ShiftLeft') || this.autoSprinting || forwardAutoRun || (forward > 0.15 && len > sprintThresh)) &&
        !this.knocked &&
        !this.scoped &&
        this.posture === 'stand';
      const baseMoveSpeed = this.slideTimerSec > 0
        ? 12.6
        : this.knocked
        ? 2.2
        : this.posture === 'prone'
        ? 2.6
        : this.posture === 'crouch'
        ? 4.6
        : this.scoped
        ? 4.2
        : sprinting
        ? 11.2
        : 7.4;
      const moveSpeed =
        !this.freefalling && !this.parachuting && !this.knocked && this.boost >= 60
          ? baseMoveSpeed * 1.1
          : baseMoveSpeed;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      let moveX = 0;
      let moveZ = 0;
      if (!this.freefalling && !this.parachuting) {
        const targetVx = (-sinY * forward + cosY * strafe) * moveSpeed;
        const targetVz = (-cosY * forward - sinY * strafe) * moveSpeed;
        const hasMoveInput = len > 0.05;
        const dampRate = hasMoveInput ? 26 : 32;
        this.groundVx = THREE.MathUtils.damp(this.groundVx, targetVx, dampRate, dt);
        this.groundVz = THREE.MathUtils.damp(this.groundVz, targetVz, dampRate, dt);
        if (!hasMoveInput && Math.hypot(this.groundVx, this.groundVz) < 0.06) {
          this.groundVx = 0;
          this.groundVz = 0;
        }
        moveX = this.groundVx * dt;
        moveZ = this.groundVz * dt;
      }
      if (!this.freefalling && !this.parachuting && this.landingImpactSec > 0 && Math.hypot(this.landingRollVx, this.landingRollVz) > 0.25) {
        if (len > 0.15) {
          this.landingRollVx *= Math.exp(-12 * dt);
          this.landingRollVz *= Math.exp(-12 * dt);
        }
        moveX += this.landingRollVx * dt;
        moveZ += this.landingRollVz * dt;
        const rollDecay = Math.exp(-9.5 * dt);
        this.landingRollVx *= rollDecay;
        this.landingRollVz *= rollDecay;
      } else if (!this.freefalling && !this.parachuting) {
        this.landingRollVx = 0;
        this.landingRollVz = 0;
      }
      let vaultMidAir = false;
      let vaultAnimProgress = -1;
      let vaultAnimKind: 'window' | 'wall' = 'window';
      let cachedGroundFloorY: number | null = null;
      if (this.vaultState) {
        const vs = this.vaultState;
        vs.t = Math.min(vs.dur, vs.t + dt);
        const vp = vs.t / vs.dur;
        vaultAnimProgress = vp;
        vaultAnimKind = vs.kind ?? 'window';
        if (vs.kind === 'wall') {
          if (vp < 0.52) {
            const u = vp / 0.52;
            const xzT = 1 - Math.pow(1 - u, 3);
            const yT = 1 - Math.pow(1 - u, 2.2);
            this.px = THREE.MathUtils.lerp(vs.startX, vs.entryX, xzT);
            this.pz = THREE.MathUtils.lerp(vs.startZ, vs.entryZ, xzT);
            this.py = THREE.MathUtils.lerp(vs.startY, vs.sillCrossY, yT);
            vaultMidAir = u >= 0.35;
          } else {
            const u = (vp - 0.52) / 0.48;
            const xzT = u * u * (3 - 2 * u);
            this.px = THREE.MathUtils.lerp(vs.entryX, vs.endX, xzT);
            this.pz = THREE.MathUtils.lerp(vs.entryZ, vs.endZ, xzT);
            this.py = THREE.MathUtils.lerp(vs.sillCrossY, vs.endY, u * u) + Math.sin(u * Math.PI) * 0.08;
            vaultMidAir = u < 0.55;
          }
          this.visualPy = THREE.MathUtils.damp(this.visualPy, this.py, 26, dt);
          this.vy = 0;
          if (vp >= 1) {
            const safeTop = this.resolveEntityCollisions(vs.endX, vs.endZ, vs.endY + 0.14, 0.36);
            this.px = safeTop.x;
            this.pz = safeTop.z;
            const topCheck = this.walkSurfaceHeightAt(this.px, this.pz, vs.endY + 0.08);
            this.py = Math.abs(topCheck - vs.endY) <= 0.35 ? vs.endY : topCheck;
            this.visualPy = this.py;
            cachedGroundFloorY = this.py;
            this.vy = 0;
            this.groundVx *= 0.4;
            this.groundVz *= 0.4;
            this.landingImpactSec = 0.14;
            gameAudio.playLandingThud(false);
            this.posture = 'stand';
            this.localRig.setPosture('stand');
            this.vaultState = null;
            this.windowPushAccum = 0;
            this.syncOnlineStateNow();
          }
        } else {
          if (vp < 0.34) {
            // Phase 1: Approach & plant hands on window sill while lifting knees cleanly above trim
            const u = vp / 0.34;
            const xzT = u * u * (3 - 2 * u);
            const yT = 1 - Math.pow(1 - u, 2.2);
            this.px = THREE.MathUtils.lerp(vs.startX, vs.entryX, xzT);
            this.pz = THREE.MathUtils.lerp(vs.startZ, vs.entryZ, xzT);
            this.py = THREE.MathUtils.lerp(vs.startY, vs.sillCrossY, yT);
            vaultMidAir = u >= 0.4;
          } else if (vp < 0.70) {
            // Phase 2: Tucked parkour glide cleanly through the open window gap (under header, above sill)
            const u = (vp - 0.34) / 0.36;
            const xzT = u * u * (3 - 2 * u);
            this.px = THREE.MathUtils.lerp(vs.entryX, vs.midExitX, xzT);
            this.pz = THREE.MathUtils.lerp(vs.entryZ, vs.midExitZ, xzT);
            this.py = vs.sillCrossY + Math.sin(u * Math.PI) * 0.08;
            vaultMidAir = true;
          } else {
            // Phase 3: Extend legs down onto interior/exterior floor with natural recovery momentum
            const u = (vp - 0.70) / 0.30;
            const xzT = 1 - (1 - u) * (1 - u);
            this.px = THREE.MathUtils.lerp(vs.midExitX, vs.endX, xzT);
            this.pz = THREE.MathUtils.lerp(vs.midExitZ, vs.endZ, xzT);
            this.py = vs.isHighDrop
              ? Math.max(vs.endY, vs.sillCrossY - u * u * 0.52)
              : THREE.MathUtils.lerp(vs.sillCrossY, vs.endY, u * u);
            vaultMidAir = vs.isHighDrop || u < 0.42;
          }
          this.visualPy = THREE.MathUtils.damp(this.visualPy, this.py, 26, dt);
          this.vy = 0;
          if (vp >= 1) {
            const resolveY = vs.isHighDrop ? this.py : vs.endY;
            const safeVault = this.resolveEntityCollisions(vs.endX, vs.endZ, resolveY, 0.52);
            this.px = safeVault.x;
            this.pz = safeVault.z;
            const outDx = vs.endX - vs.midExitX;
            const outDz = vs.endZ - vs.midExitZ;
            const outLen = Math.hypot(outDx, outDz) || 1;
            if (vs.isHighDrop) {
              this.vy = -2.0;
              this.landingRollVx = (outDx / outLen) * 2.1;
              this.landingRollVz = (outDz / outLen) * 2.1;
            } else {
              this.py = this.walkSurfaceHeightAt(this.px, this.pz, vs.endY);
              cachedGroundFloorY = this.py;
              // Smoothly preserve forward exit momentum when continuing to hold forward
              this.groundVx = forward > 0.25 ? (outDx / outLen) * 6.2 : 0;
              this.groundVz = forward > 0.25 ? (outDz / outLen) * 6.2 : 0;
              this.landingImpactSec = 0.16;
              gameAudio.playLandingThud(false);
            }
            this.visualPy = this.py;
            this.posture = 'stand';
            this.localRig.setPosture('stand');
            this.vaultState = null;
            this.windowPushAccum = 0;
            this.syncOnlineStateNow();
          }
        }
      } else {
        this.landingImpactSec = Math.max(0, this.landingImpactSec - dt);
        this.landingFlipSec = Math.max(0, this.landingFlipSec - dt);
        const floorY = this.walkSurfaceHeightAt(this.px, this.pz, this.py);
        cachedGroundFloorY = floorY;

        if (this.freefalling) {
          // BGMI Freefall: horizontal spread-eagle glide vs head-first vertical dive
          const lookDiveT = THREE.MathUtils.clamp((-this.pitch - 0.18) / 0.44, 0, 1);
          const smoothDive = lookDiveT * lookDiveT * (3 - 2 * lookDiveT);
          const targetDive = forward > 0.1 ? smoothDive : 0;
          this.freefallDiveFactor = THREE.MathUtils.damp(this.freefallDiveFactor, targetDive, 5.2, dt);
          this.skySteerBank = THREE.MathUtils.damp(this.skySteerBank, THREE.MathUtils.clamp(strafe, -1, 1), 6.0, dt);

          const isFlaringBack = forward < -0.1;
          const targetVy = isFlaringBack
            ? -13.8
            : THREE.MathUtils.lerp(-17.8, -36.2, this.freefallDiveFactor);
          this.vy = THREE.MathUtils.damp(this.vy, targetVy, 3.6, dt);

          const horizMag =
            forward > 0.1
              ? THREE.MathUtils.lerp(24.5, 11.5, this.freefallDiveFactor)
              : isFlaringBack
              ? 6.5
              : Math.abs(strafe) > 0.1
              ? 12.5
              : 4.0;
          const desiredVx = (-sinY * forward + cosY * strafe * 0.72) * horizMag;
          const desiredVz = (-cosY * forward - sinY * strafe * 0.72) * horizMag;
          this.horizVx = THREE.MathUtils.damp(this.horizVx, desiredVx, 3.4, dt);
          this.horizVz = THREE.MathUtils.damp(this.horizVz, desiredVz, 3.4, dt);

          this.px = THREE.MathUtils.clamp(this.px + this.horizVx * dt, -258, 258);
          this.pz = THREE.MathUtils.clamp(this.pz + this.horizVz * dt, -258, 258);
          if (
            this.followingJumpLeader &&
            !this.isOffline &&
            this.jumpLeaderId &&
            this.jumpLeaderId !== this.localPlayerId
          ) {
            const leaderActor = this.remoteActors.find(
              (a) => a.id === this.jumpLeaderId && a.alive && !a.inPlane
            );
            if (leaderActor) {
              const targetX = THREE.MathUtils.clamp(leaderActor.x + 2.5, -256, 256);
              const targetZ = THREE.MathUtils.clamp(leaderActor.z + 2.0, -256, 256);
              this.px = THREE.MathUtils.damp(this.px, targetX, 3.2, dt);
              this.pz = THREE.MathUtils.damp(this.pz, targetZ, 3.2, dt);
              if (leaderActor.parachuting && !this.parachuting) {
                this.openParachute();
              }
            }
          }
          this.py += this.vy * dt;
          this.visualPy = this.py;

          const speedRaw = Math.hypot(this.horizVx, this.vy * 1.25, this.horizVz);
          this.skydivingSpeedKmh = Math.min(234, Math.round(speedRaw * 4.9));
          this.skydivingPitchMode = this.freefallDiveFactor > 0.55 ? 'dive' : 'glide';

          // High-altitude air-rush vapor streaks around skydiver (lightweight rate to keep frame time silky smooth)
          if (Math.random() < dt * (4 + this.freefallDiveFactor * 4)) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 0.65 + Math.random() * 0.85;
            this.spawnDustPuff(
              this.px + Math.cos(ang) * rad,
              this.py - 0.5,
              this.pz + Math.sin(ang) * rad,
              0.72,
              0.42,
              0.26,
              0xe2e8f0,
              0,
              12 + this.freefallDiveFactor * 8,
              0
            );
          }
          const updatedFloorY = this.walkSurfaceHeightAt(this.px, this.pz, this.py);
          if (this.py <= updatedFloorY + PARACHUTE_AUTO_OPEN_WORLD_AGL) {
            this.openParachute();
          }
        } else if (this.parachuting) {
          this.chuteOpenSec = Math.min(1, this.chuteOpenSec + dt / 0.42);
          this.skySteerBank = THREE.MathUtils.damp(this.skySteerBank, THREE.MathUtils.clamp(strafe, -1, 1), 5.0, dt);

          const altAboveFloor = Math.max(0, this.py - floorY);
          const nearGroundFlare = altAboveFloor <= 4.5;
          const chuteDiving = forward > 0.1 && !nearGroundFlare;
          const chuteBraking = forward < -0.1 || nearGroundFlare;

          const targetSink = nearGroundFlare
            ? -4.2
            : chuteDiving
            ? -10.8
            : chuteBraking
            ? -3.8
            : -5.8;
          this.vy = THREE.MathUtils.damp(this.vy, targetSink, 6.2, dt);

          const chuteHoriz = chuteDiving ? 18.5 : chuteBraking ? 3.5 : 8.5;
          const baseGlideFwd = Math.abs(forward) < 0.1 ? 0.55 : forward;
          const desiredVx = (-sinY * baseGlideFwd + cosY * strafe * 0.7) * chuteHoriz;
          const desiredVz = (-cosY * baseGlideFwd - sinY * strafe * 0.7) * chuteHoriz;
          this.horizVx = THREE.MathUtils.damp(this.horizVx, desiredVx, 4.2, dt);
          this.horizVz = THREE.MathUtils.damp(this.horizVz, desiredVz, 4.2, dt);
          this.freefallDiveFactor = THREE.MathUtils.damp(this.freefallDiveFactor, chuteDiving ? 0.65 : 0, 5.0, dt);

          this.px = THREE.MathUtils.clamp(this.px + this.horizVx * dt, -258, 258);
          this.pz = THREE.MathUtils.clamp(this.pz + this.horizVz * dt, -258, 258);
          this.py += this.vy * dt;
          this.visualPy = this.py;

          this.skydivingSpeedKmh = Math.min(92, Math.round(Math.hypot(this.horizVx, this.vy, this.horizVz) * 3.6));
          this.skydivingPitchMode = nearGroundFlare
            ? 'flare'
            : chuteDiving
            ? 'chute_dive'
            : chuteBraking
            ? 'flare'
            : 'chute_glide';

          const touchFloorY = this.walkSurfaceHeightAt(this.px, this.pz, this.py);
          if (this.py <= touchFloorY) {
            const safeTouch = this.resolveEntityCollisions(this.px, this.pz, touchFloorY, 0.58);
            this.px = safeTouch.x;
            this.pz = safeTouch.z;
            this.py = this.walkSurfaceHeightAt(this.px, this.pz, touchFloorY);
            this.visualPy = this.py;
            this.vy = 0;
            this.landingRollVx = this.horizVx * 0.42;
            this.landingRollVz = this.horizVz * 0.42;
            this.horizVx = 0;
            this.horizVz = 0;
            this.freefallDiveFactor = 0;
            this.skySteerBank = 0;
            this.chuteOpenSec = 0;
            this.skydivingSpeedKmh = 0;
            this.parachuting = false;
            this.wasAirborne = false;
            this.landingImpactSec = 0.52;
            this.landingFlipSec = 0.68;
            gameAudio.playLandingThud(true);
            this.triggerHaptic(38, 'ui');
            this.localRig.setParachuteOpen(false);
            this.localRig.setSkydivingState(false, false);
            this.localRig.setSkydivingMotion?.(0, 0, 0);
            for (let d = 0; d < 8; d++) {
              const ang = (d / 8) * Math.PI * 2;
              this.spawnDustPuff(
                this.px + Math.cos(ang) * 0.6,
                this.py + 0.28,
                this.pz + Math.sin(ang) * 0.6,
                1.75,
                0.9,
                0.45,
                0xcbd5e1,
                Math.cos(ang) * 1.7,
                0.72,
                Math.sin(ang) * 1.7
              );
            }
          }
        } else {
          const resolved = this.moveWithCollisions(this.px, this.pz, moveX, moveZ, this.py, 0.58);
          const blockedDist = Math.hypot(moveX, moveZ) - Math.hypot(resolved.x - this.px, resolved.z - this.pz);
          this.px = resolved.x;
          this.pz = resolved.z;
          // Auto-vault smoothly through open windows when player pushes forward into the window sill
          if (
            !this.knocked &&
            this.posture === 'stand' &&
            forward > 0.45 &&
            !this.scoped &&
            blockedDist > Math.hypot(moveX, moveZ) * 0.45 &&
            Math.abs(this.vy) < 0.8
          ) {
            this.windowPushAccum += dt;
            if (this.windowPushAccum >= 0.14) {
              const mvLen = Math.hypot(moveX, moveZ) || 1;
              const mvDirX = moveX / mvLen;
              const mvDirZ = moveZ / mvLen;
              const autoWin = findVaultableWindowAhead(this.colliders, this.px, this.py, this.pz, mvDirX, mvDirZ);
              if (autoWin) {
                const endY = this.walkSurfaceHeightAt(autoWin.crossX, autoWin.crossZ, autoWin.crossY);
                const sillCrossY = Math.max(autoWin.sillY + 0.12, Math.min(this.py + 0.35, autoWin.sillY + 0.22));
                const isHighDrop = autoWin.sillY - endY > 2.2;
                this.vaultState = {
                  kind: 'window',
                  startX: this.px,
                  startY: this.py,
                  startZ: this.pz,
                  entryX: autoWin.entryX,
                  entryZ: autoWin.entryZ,
                  midExitX: autoWin.midExitX,
                  midExitZ: autoWin.midExitZ,
                  sillCrossY,
                  endX: autoWin.crossX,
                  endY,
                  endZ: autoWin.crossZ,
                  isHighDrop,
                  t: 0,
                  dur: 0.48,
                };
                this.windowPushAccum = 0;
                this.vy = 0;
                this.slideTimerSec = 0;
                this.syncOnlineStateNow();
              }
            }
          } else {
            this.windowPushAccum = Math.max(0, this.windowPushAccum - dt * 2);
          }
          const groundFloorY =
            Math.hypot(moveX, moveZ) > 0.0005
              ? this.walkSurfaceHeightAt(this.px, this.pz, this.py)
              : cachedGroundFloorY ?? this.walkSurfaceHeightAt(this.px, this.pz, this.py);
          cachedGroundFloorY = groundFloorY;
          this.vy -= 22.0 * dt;
          this.py += this.vy * dt;
          if (this.py <= groundFloorY) {
            this.py = groundFloorY;
            this.vy = 0;
          } else if (!this.wasAirborne && this.vy <= 0 && this.py - groundFloorY <= 0.38) {
            this.py = groundFloorY;
            this.vy = 0;
          }
          this.visualPy = THREE.MathUtils.damp(this.visualPy, this.py, 22, dt);
          // Subtle sprint / slide footstep dust kicks cleanly behind heels
          const curHorizSpd = Math.hypot(this.groundVx, this.groundVz);
          if ((sprinting || this.slideTimerSec > 0) && curHorizSpd > 6.5 && Math.abs(this.py - groundFloorY) < 0.16) {
            this.sprintDustAccum += dt;
            if (this.sprintDustAccum >= (this.slideTimerSec > 0 ? 0.11 : 0.28)) {
              this.sprintDustAccum = 0;
              const isSnowGround = this.pz < -105 || groundFloorY > 22;
              const invSpd = 1 / Math.max(0.1, curHorizSpd);
              const trailX = this.px - this.groundVx * invSpd * 0.34 + (Math.random() - 0.5) * 0.22;
              const trailZ = this.pz - this.groundVz * invSpd * 0.34 + (Math.random() - 0.5) * 0.22;
              this.spawnDustPuff(
                trailX,
                groundFloorY + 0.09,
                trailZ,
                this.slideTimerSec > 0 ? 0.44 : 0.28,
                0.28,
                this.slideTimerSec > 0 ? 0.22 : 0.14,
                isSnowGround ? 0xdbe4ef : 0x8c857b,
                -this.groundVx * 0.12,
                0.36,
                -this.groundVz * 0.12
              );
            }
          } else {
            this.sprintDustAccum = 0;
          }
        }
      }

      const currentFloorY = cachedGroundFloorY ?? this.walkSurfaceHeightAt(this.px, this.pz, this.py);
      const airborneNow =
        !this.freefalling &&
        !this.parachuting &&
        !this.vaultState &&
        this.py > currentFloorY + 0.14;
      if (this.wasAirborne && !airborneNow && this.py <= currentFloorY + 0.08) {
        this.landingImpactSec = 0.24;
        gameAudio.playLandingThud(false);
        for (let d = 0; d < 4; d++) {
          const ang = (d / 4) * Math.PI * 2 + 0.4;
          this.spawnDustPuff(
            this.px + Math.cos(ang) * 0.42,
            currentFloorY + 0.08,
            this.pz + Math.sin(ang) * 0.42,
            0.52,
            0.34,
            0.2,
            0xcbd5e1,
            Math.cos(ang) * 0.75,
            0.28,
            Math.sin(ang) * 0.75
          );
        }
      }
      this.wasAirborne = airborneNow;
      const landImpactNorm = THREE.MathUtils.clamp(this.landingImpactSec / 0.36, 0, 1);
      const landFlipNorm =
        this.landingFlipSec > 0 ? 1 - THREE.MathUtils.clamp(this.landingFlipSec / 0.68, 0, 1) : 0;

      const zoomedScopeOverlay =
        this.scoped &&
        !this.cantedActive &&
        this.activeScope !== 'iron' &&
        this.activeScope !== 'red_dot' &&
        this.activeScope !== 'holo';
      const showLocalRigNow =
        (this.perspective === 'tpp' && !zoomedScopeOverlay) || this.parachuting || this.freefalling;
      this.localRig.root.visible = showLocalRigNow;
      this.localRig.setTeamMarker(showLocalRigNow && this.alive && !this.inPlane, this.knocked, 1);
      this.localRig.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
      this.localRig.setSkydivingState(this.freefalling, this.parachuting);
      this.localRig.setSkydivingMotion?.(this.freefallDiveFactor, this.skySteerBank, this.chuteOpenSec);
      this.localRig.setPosture(this.posture);
      const rigAirborne = airborneNow || vaultMidAir;
      this.localRig.setJumpState?.(rigAirborne, landImpactNorm, landFlipNorm);
      this.localRig.root.position.set(this.px, this.visualPy, this.pz);
      this.localRig.root.rotation.y = this.yaw + Math.PI;
      this.localRig.root.scale.setScalar(1);
      const strideSpeedNorm = rigAirborne || this.vaultState || this.freefalling || this.parachuting ? 0 : this.knocked ? len * 0.5 : len;
      const isFiringNow =
        (this.mouseDownLeft || this.mobileFiring) &&
        !this.knocked &&
        !this.freefalling &&
        !this.parachuting;
      if (this.activeEmote) {
        if (len > 0.1 || isFiringNow || this.knocked || this.vy > 0.5 || this.isSwimming || this.scoped) {
          this.activeEmote = null;
          this.emoteRemainSec = 0;
          this.localRig.setEmote?.(null);
          this.emitHudNow();
        } else {
          this.emoteElapsedSec += dt;
          this.emoteRemainSec -= dt;
          if (this.emoteRemainSec <= 0) {
            this.activeEmote = null;
            this.emoteRemainSec = 0;
            this.localRig.setEmote?.(null);
            this.emitHudNow();
          } else {
            this.localRig.setEmote?.(this.activeEmote, this.emoteElapsedSec);
          }
        }
      } else {
        this.localRig.setEmote?.(null);
      }
      this.localRig.animateStride(strideSpeedNorm, this.elapsedSec);
      const glbSpeedNorm =
        rigAirborne || this.vaultState || this.freefalling || this.parachuting
          ? 0
          : this.knocked || this.posture === 'prone'
          ? len * 0.38
          : sprinting
          ? Math.max(0.84, len)
          : Math.min(0.42, len * 0.58);
      this.glbController?.update(dt, {
        speedNorm: glbSpeedNorm,
        isShooting: this.muzzleTimer > 0 || isFiringNow,
        posture: this.posture,
        knocked: this.knocked,
        parachuting: this.parachuting,
        freefalling: this.freefalling,
        diveFactor: this.freefallDiveFactor,
        steerBank: this.skySteerBank,
        swimming: this.isSwimming,
        seated: false,
        peekLean: this.peekLean,
        lobbyStance: false,
        timeSec: this.elapsedSec,
        activeEmote: this.activeEmote,
        emotePhaseSec: this.emoteElapsedSec,
        airborne: rigAirborne && vaultAnimProgress < 0,
        landingImpact: landImpactNorm,
        landingFlip: landFlipNorm,
        vaultProgress: vaultAnimProgress >= 0 ? vaultAnimProgress : undefined,
        vaultKind: vaultAnimProgress >= 0 ? vaultAnimKind : undefined,
        recoilZ: this.weaponSpringState.recoilZ,
        recoilPitch: this.weaponSpringState.recoilPitch,
        drawDrop: this.weaponSpringState.drawDrop,
        drawTilt: this.weaponSpringState.drawTilt,
      });
      this.localRig.gunGroup.position.y += this.weaponSpringState.drawDrop;
      this.localRig.gunGroup.position.z = 0.32 + this.weaponSpringState.recoilZ;
      this.localRig.gunGroup.rotation.x = this.weaponSpringState.recoilPitch;
      this.localRig.gunGroup.rotation.z = this.weaponSpringState.drawTilt;

      if (
        (this.mouseDownLeft || this.mobileFiring || this.burstShotsRemaining > 0) &&
        !this.knocked &&
        !this.freefalling &&
        !this.parachuting
      ) {
        this.fireWeapon();
      }

      this._interactScanAccum += dt;
      const runInteractScan = this._interactScanAccum >= 0.1;
      if (runInteractScan) this._interactScanAccum = 0;

      // Auto-Open Doors Setting (throttled to 10 Hz)
      if (runInteractScan && this.settings.autoOpenDoors && !this.freefalling && !this.parachuting) {
        for (const d of this.doors) {
          const ddx = d.doorX - this.px;
          const ddz = d.doorZ - this.pz;
          const distSq = ddx * ddx + ddz * ddz;
          if (!d.open && distSq < 4.84 && !this.autoOpenedDoors.has(d.id) && Math.abs(this.py - (d.doorY - 1.2)) < 2.15) {
            this.autoOpenedDoors.add(d.id);
            this.toggleNearbyDoor(d, this.px, this.pz, true);
          } else if (distSq > 12.25) {
            this.autoOpenedDoors.delete(d.id);
          }
        }
      }

      // Boost Passive HP Regen when Boost > 0
      if (this.boost > 0 && this.alive && !this.knocked) {
        this.boost = Math.max(0, this.boost - 2.5 * dt);
        if (this.hp < 100) {
          this.boostHealAccum += (this.boost >= 60 ? 3.2 : 2.2) * dt;
          if (this.boostHealAccum >= 1.0) {
            const heal = Math.floor(this.boostHealAccum);
            this.boostHealAccum -= heal;
            this.hp = Math.min(100, this.hp + heal);
            if (!this.isOffline) {
              this.lastLocalHealMs = performance.now();
              this.callbacks.sendWsMessage?.({ type: 'heal', hp: Math.round(this.hp) });
            }
          }
        }
      }

      // Position & animate 3D Pet Companion beside player on ground
      if (this.inGamePetRig) {
        const showPet =
          this.alive && !this.inPlane && !this.freefalling && !this.parachuting && !this.activeVehicleId;
        this.inGamePetRig.root.visible = showPet;
        if (showPet) {
          const petX = this.px + cosY * 1.15 + sinY * 0.75;
          const petZ = this.pz - sinY * 1.15 + cosY * 0.75;
          const petY = this.walkSurfaceHeightAt(petX, petZ);
          this.inGamePetRig.root.position.x = THREE.MathUtils.damp(this.inGamePetRig.root.position.x || petX, petX, 8, dt);
          this.inGamePetRig.root.position.z = THREE.MathUtils.damp(this.inGamePetRig.root.position.z || petZ, petZ, 8, dt);
          this.inGamePetRig.root.position.y = petY;
          this.inGamePetRig.root.rotation.y = this.yaw + Math.PI;
          const petAnim = len > 0.2 ? (this.localPet === 'parrot' ? 'fly' : 'run') : 'idle';
          this.inGamePetRig.animate(this.elapsedSec, petAnim, len);
        }
      }

      // Auto-Loot Setting (throttled to 10 Hz, squared-distance check before upgrade evaluation)
      if (runInteractScan && this.settings.autoLoot && !this.freefalling && !this.parachuting && !this.knocked) {
        const p = this.settings.pickup;
        for (const item of this.lootMeshes.values()) {
          if (item.data.claimed) continue;
          const ldx = item.data.x - this.px;
          const ldz = item.data.z - this.pz;
          if (ldx * ldx + ldz * ldz >= 3.4225) continue;
          const k = item.data.kind;
          const isUpgradeItem =
            (k === 'medkit' && p.meds && this.medkits < p.caps.medkits) ||
            (k === 'firstaid' && p.meds && this.firstAids < p.caps.medkits + 2) ||
            (k === 'bandage' && p.meds && this.bandages < p.caps.bandages) ||
            (k === 'cooldrink' && p.meds && this.coolDrinks < 4) ||
            (k === 'painkiller' && p.meds && this.painkillers < 3) ||
            ((k === 'vest1' || k === 'vest2' || k === 'vest3' || k === 'armor') &&
              p.armor &&
              ((k === 'vest3' && this.vestLevel < 3) || (k === 'vest2' && this.vestLevel < 2) || this.armor < 40)) ||
            ((k === 'helmet1' || k === 'helmet2' || k === 'helmet3' || k === 'helmet') &&
              p.helmet &&
              ((k === 'helmet3' && this.helmetLevel < 3) || (k === 'helmet2' && this.helmetLevel < 2) || this.helmetHp < 40)) ||
            (k === 'ammo' && p.ammo && this.reserveAmmo < p.caps.ammo556) ||
            (k === 'frag' && p.grenades && this.fragCount < p.caps.frags) ||
            (k === 'smoke' && p.grenades && this.smokeCount < p.caps.smokes) ||
            (k === 'molotov' && p.grenades && this.molotovCount < (p.caps.molotovs ?? 2)) ||
            (k === 'bag1' && p.backpack && this.bagLevel < 1) ||
            (k === 'bag2' && p.backpack && this.bagLevel < 2) ||
            (k === 'bag3' && p.backpack && this.bagLevel < 3) ||
            (k === 'scope4x' && p.scopes && !this.hasScope4x) ||
            (k === 'comp' && p.attachments && !this.hasComp) ||
            (k === 'extmag' && p.attachments && !this.hasExtMag) ||
            (PRIMARY_WEAPON_IDS.includes(k as WeaponId) && (!this.weaponSlots.slot1 || !this.weaponSlots.slot2));
          if (!isUpgradeItem) continue;
          this.pickupLootNode(item.data);
          break;
        }
      }
    } else {
      // TDM 3-second Respawn Death Collapse Pose
      this.localDeathProgress = Math.min(1, this.localDeathProgress + dt / 0.85);
      this.localRig.root.visible = true;
      this.localRig.setProceduralBodyVisible?.(!this.glbController?.hasActiveModel());
      this.localRig.setDeadState?.(true, this.localDeathProgress);
      this.glbController?.update(dt, {
        speedNorm: 0,
        isShooting: false,
        posture: 'stand',
        knocked: false,
        dead: true,
        deathProgress: this.localDeathProgress,
        parachuting: false,
        freefalling: false,
        swimming: false,
        seated: false,
        peekLean: 0,
        lobbyStance: false,
        timeSec: this.elapsedSec,
      });
    }

    // Revive Channel Progress (holding R / Interact button near knocked teammate)
    if (this.revivingHeld && !this.knocked && !this.inPlane && !this.freefalling && !this.parachuting) {
      const knockedMate = this.findNearestKnockedTeammate();
      if (knockedMate) {
        this.reviveTargetId = knockedMate.id;
        this.reviveProgress = Math.min(1, this.reviveProgress + dt / 3.0);
        if (this.reviveProgress >= 1) {
          this.reviveProgress = 0;
          this.revivingHeld = false;
          gameAudio.playRevive();
          if (this.isOffline) {
            const bot = this.offlineBots.find((b) => b.id === knockedMate.id);
            if (bot) {
              bot.knocked = false;
              bot.hp = 40;
              bot.bleedHp = 100;
            }
          } else {
            this.callbacks.sendWsMessage?.({ type: 'revive', targetId: knockedMate.id });
          }
        }
      } else {
        this.reviveTargetId = null;
        this.reviveProgress = 0;
        this.revivingHeld = false;
      }
    } else {
      this.reviveProgress = 0;
    }

    if (!this.alive && this.tdmRespawnSec <= 0) {
      this.localDeathProgress = Math.min(1, this.localDeathProgress + dt / 0.85);
    }

    // Update non-driven vehicle meshes smoothly
    for (const [id, v] of this.vehicleMeshes.entries()) {
      if (id === this.activeVehicleId) continue;
      v.rig.root.position.x = THREE.MathUtils.damp(v.rig.root.position.x, v.state.x, 12, dt);
      v.rig.root.position.y = THREE.MathUtils.damp(v.rig.root.position.y, v.state.y, 12, dt);
      v.rig.root.position.z = THREE.MathUtils.damp(v.rig.root.position.z, v.state.z, 12, dt);
      v.rig.root.rotation.y = v.state.yaw;
    }

    // Offline 10-Min (600s) 4-Zone Simulation + Zone Air Drops + Red Zone + Squad/Solo AI
    if (this.isOffline && this.modeVariant !== 'training') {
      const isTdm = this.modeVariant.startsWith('tdm_');
      const combatActive = this.matchPhase === 'plane';
      let currentAliveCount = this.alive ? 1 : 0;
      for (let i = 0; i < this.offlineBots.length; i++) {
        if (this.offlineBots[i].alive) currentAliveCount++;
      }
      this.aliveCount = currentAliveCount;
      if (combatActive) {
        if (this.matchElapsedSec < MATCH_DURATION_SEC) {
          this.matchElapsedSec = Math.min(MATCH_DURATION_SEC, this.matchElapsedSec + dt);
        } else {
          this.suddenDeathTimerSec += dt;
        }
        if (currentAliveCount < this.lastAliveCountTrack) {
          this.lastAliveCountTrack = currentAliveCount;
          this.lastElimElapsedSec = this.matchElapsedSec;
        }
      }
      const noElimSec = Math.max(0, this.matchElapsedSec - this.lastElimElapsedSec);
      const pastDropWindow = combatActive && !isTdm && this.matchElapsedSec >= PLANE_SEC + 16;

      if (combatActive && !isTdm) {
        // Dynamic endgame circle acceleration so Classic/Ranked never stalls at last 5-10 survivors
        let zoneSpeedMult = 1.0;
        if (pastDropWindow) {
          if (currentAliveCount <= 3) zoneSpeedMult = 4.6;
          else if (currentAliveCount <= 6) zoneSpeedMult = 3.5;
          else if (currentAliveCount <= 10) zoneSpeedMult = 2.5;
          else if (currentAliveCount <= 14) zoneSpeedMult = 1.65;
          if (currentAliveCount <= 10 && noElimSec >= 18) {
            zoneSpeedMult = Math.min(6.0, zoneSpeedMult + 1.8);
          }
        }
        this.zoneClockSec = Math.min(MATCH_DURATION_SEC, this.zoneClockSec + dt * zoneSpeedMult);
      }
      const zoneCfg =
        ZONE_SCHEDULE_10MIN.find(
          (z) => this.zoneClockSec >= z.startSec && this.zoneClockSec <= z.endSec
        ) ?? ZONE_SCHEDULE_10MIN[ZONE_SCHEDULE_10MIN.length - 1];
      if (!isTdm) {
        const zp = Math.max(0, Math.min(1, (this.zoneClockSec - zoneCfg.startSec) / (zoneCfg.endSec - zoneCfg.startSec)));
        if (this.zoneStage !== zoneCfg.stage) {
          this.zoneStage = zoneCfg.stage;
          const nextDz = HIMACHAL_DROP_ZONES[(zoneCfg.stage * 3) % HIMACHAL_DROP_ZONES.length];
          const shrinkFactor = zoneCfg.stage >= 3 ? 0.14 : 0.28;
          this.nextZoneX = THREE.MathUtils.lerp(this.zoneX, nextDz.x * shrinkFactor, 0.5);
          this.nextZoneZ = THREE.MathUtils.lerp(this.zoneZ, nextDz.z * shrinkFactor, 0.5);
        }
        const centerDamp = pastDropWindow && currentAliveCount <= 10 ? 0.52 : 0.08;
        this.zoneX = THREE.MathUtils.damp(this.zoneX, this.nextZoneX, centerDamp, dt);
        this.zoneZ = THREE.MathUtils.damp(this.zoneZ, this.nextZoneZ, centerDamp, dt);
        const cfgRadius = zoneCfg.startRadius + (zoneCfg.endRadius - zoneCfg.startRadius) * zp;
        let nextRad = cfgRadius;
        if (this.zoneClockSec >= 720) {
          const lateP = Math.min(1, (this.zoneClockSec - 720) / 85);
          nextRad = Math.max(0, cfgRadius * (1 - lateP));
        }
        if (pastDropWindow && currentAliveCount <= 10 && noElimSec >= 12) {
          nextRad = Math.min(nextRad, Math.max(0, this.zoneRadius - 3.6 * dt));
        } else if (pastDropWindow && currentAliveCount <= 8 && this.zoneRadius <= 18) {
          nextRad = Math.min(nextRad, Math.max(0, this.zoneRadius - 1.35 * dt));
        }
        this.zoneRadius = Number.isFinite(nextRad) ? Math.max(0, Math.min(this.zoneRadius, nextRad)) : 0;
        this.nextZoneRadius = this.zoneClockSec >= 720 ? 0 : Math.min(this.zoneRadius, zoneCfg.endRadius);
        if (combatActive && this.zoneRadius <= 0.25) {
          this.zeroZoneTimerSec += dt;
        }

        // Spawn 1 Air Drop inside Safe Zone for every Zone Stage (1, 2, 3, 4)
        if (combatActive && !this.spawnedDropStages.has(zoneCfg.stage)) {
          this.spawnedDropStages.add(zoneCfg.stage);
          this.spawnZoneAirDrop(zoneCfg.stage);
        }
      }

      // Red Bombing Zone Cycle in Offline Classic BR Mode
      if (combatActive && !isTdm && this.planeProgress > 0.2) {
        if (this.redZone.active) {
          this.redZone.timerSec = Math.max(0, this.redZone.timerSec - dt);
          this.redZoneArtilleryAccum += dt;
          if (this.redZoneArtilleryAccum >= 1.35) {
            this.redZoneArtilleryAccum = 0;
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(Math.random()) * this.redZone.radius;
            const bx = this.redZone.x + Math.cos(ang) * rad;
            const bz = this.redZone.z + Math.sin(ang) * rad;
            const by = surfaceHeightAt(bx, bz);
            this.spawnArtilleryVisual(bx, by, bz);

            // Damage outdoor player (indoor Pahadi houses shelter you!)
            if (
              !this.inPlane &&
              !this.freefalling &&
              !this.parachuting &&
              this.alive &&
              getFloorPadHeightAt(this.px, this.pz, this.floorPads, this.py) === null
            ) {
              const dp = Math.hypot(this.px - bx, this.pz - bz);
              if (dp < 14) {
                this.applyOfflineDamageToPlayer(Math.round(48 * (1 - dp / 14)), 'Red Zone', bx, bz);
                if (!this.alive) return;
              }
            }
            for (const bot of this.offlineBots) {
              if (!bot.alive || bot.inPlane || bot.freefalling || bot.parachuting) continue;
              if (getFloorPadHeightAt(bot.x, bot.z, this.floorPads, bot.y) !== null) continue;
              const db = Math.hypot(bot.x - bx, bot.z - bz);
              if (db < 14) {
                this.damageOfflineBot(bot, Math.round(52 * (1 - db / 14)), 'Red Zone Artillery');
              }
            }
          }
          if (this.redZone.timerSec <= 0) {
            this.redZone.active = false;
            this.redZone.countdownSec = 36;
          }
        } else {
          this.redZone.countdownSec = Math.max(0, this.redZone.countdownSec - dt);
          if (this.redZone.countdownSec <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const dist = Math.random() * Math.max(20, this.zoneRadius * 0.55);
            this.redZone = {
              active: true,
              x: THREE.MathUtils.clamp(this.zoneX + Math.cos(ang) * dist, -210, 210),
              z: THREE.MathUtils.clamp(this.zoneZ + Math.sin(ang) * dist, -210, 210),
              radius: 44,
              countdownSec: 0,
              timerSec: 18,
            };
          }
        }
      }

      // Player Knocked Bleedout in Offline Mode
      if (this.knocked && this.alive) {
        this.bleedHp = Math.max(0, this.bleedHp - 4.2 * dt);
        if (this.bleedHp <= 0) {
          this.alive = false;
          this.mode = 'ended';
          this.callbacks.onMatchEnd(this.buildMatchEndResult(false, this.aliveCount, 'Bleedout', false));
          return;
        }
      }

      // Outside Zone Health Damage (active once player dropped onto ground)
      const distPlayerZone = Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ);
      if (
        combatActive &&
        !this.inPlane &&
        !this.freefalling &&
        !this.parachuting &&
        distPlayerZone > this.zoneRadius &&
        this.alive
      ) {
        this.outsideZoneAccum += dt;
        if (this.outsideZoneAccum >= 1.0) {
          this.outsideZoneAccum -= 1.0;
          const lateBoost =
            (this.zoneClockSec >= 795 ? 10 : 0) +
            (this.suddenDeathTimerSec > 0 ? 14 + Math.floor(this.suddenDeathTimerSec * 2) : 0) +
            (this.zoneRadius <= 0.25 ? 16 + Math.floor(this.zeroZoneTimerSec * 2.4) : 0);
          this.applyOfflineDamageToPlayer(Math.round(zoneCfg.dpsOutside + lateBoost), `Zone ${zoneCfg.stage}`);
          if (!this.alive) return;
        }
      } else {
        this.outsideZoneAccum = 0;
      }

      // AI Bots & Squadmates Simulation with Solid Colliders + Plane/Freefall/Parachute
      this.botAiTick = (this.botAiTick + 1) & 0x3fffffff;
      const isDoorOpenFn = (doorId: string): boolean => this.doorMap.get(doorId)?.open ?? false;
      const botsById = new Map<string, LocalBotState>();
      for (let i = 0; i < this.offlineBots.length; i++) {
        const b = this.offlineBots[i];
        if (b.alive) botsById.set(b.id, b);
      }
      for (let i = 0; i < this.offlineBots.length; i++) {
        if (this.mode !== 'playing') break;
        const bot = this.offlineBots[i];
        if (!bot.alive) continue;
        try {
        if (!WEAPON_SPECS[bot.weapon]) {
          bot.weapon = ALL_WEAPON_IDS[i % ALL_WEAPON_IDS.length];
        }
        // Guard against NaN coords or bots stuck airborne/in-plane after flight ends
        if (
          !Number.isFinite(bot.x) ||
          !Number.isFinite(bot.y) ||
          !Number.isFinite(bot.z) ||
          (combatActive &&
            !isTdm &&
            this.matchElapsedSec >= PLANE_SEC + 38 &&
            (bot.inPlane || bot.freefalling || bot.parachuting))
        ) {
          const rescuePos = findOpenRescuePosition(
            this.colliders,
            this.floorPads,
            isDoorOpenFn,
            Number.isFinite(bot.x) ? bot.x : this.zoneX,
            Number.isFinite(bot.z) ? bot.z : this.zoneZ,
            this.zoneX,
            this.zoneZ,
            surfaceHeightAt,
            0.58,
            i
          );
          bot.x = rescuePos.x;
          bot.y = rescuePos.y;
          bot.z = rescuePos.z;
          bot.inPlane = false;
          bot.freefalling = false;
          bot.parachuting = false;
          bot.stuckSec = 0;
        }
        if (bot.inPlane) continue;

        if (bot.freefalling) {
          const pdx = bot.targetX - bot.x;
          const pdz = bot.targetZ - bot.z;
          const pdist = Math.hypot(pdx, pdz) || 1;
          if (pdist > 2) {
            bot.x = THREE.MathUtils.clamp(bot.x + (pdx / pdist) * 22 * dt, -255, 255);
            bot.z = THREE.MathUtils.clamp(bot.z + (pdz / pdist) * 22 * dt, -255, 255);
            bot.yaw = Math.atan2(pdx, pdz);
          }
          bot.y -= 25 * dt;
          const floor = this.walkSurfaceHeightAt(bot.x, bot.z);
          if (bot.y <= floor + PARACHUTE_AUTO_OPEN_WORLD_AGL) {
            bot.freefalling = false;
            bot.parachuting = true;
          }
          continue;
        }

        if (bot.parachuting) {
          const pdx = bot.targetX - bot.x;
          const pdz = bot.targetZ - bot.z;
          const pdist = Math.hypot(pdx, pdz) || 1;
          if (pdist > 2) {
            bot.x = THREE.MathUtils.clamp(bot.x + (pdx / pdist) * 14 * dt, -255, 255);
            bot.z = THREE.MathUtils.clamp(bot.z + (pdz / pdist) * 14 * dt, -255, 255);
            bot.yaw = Math.atan2(pdx, pdz);
          }
          bot.y -= 7.5 * dt;
          const floor = this.walkSurfaceHeightAt(bot.x, bot.z);
          if (bot.y <= floor) {
            const safeLand = this.resolveEntityCollisions(bot.x, bot.z, floor, 0.56);
            bot.x = safeLand.x;
            bot.z = safeLand.z;
            bot.y = this.walkSurfaceHeightAt(bot.x, bot.z);
            bot.freefalling = false;
            bot.parachuting = false;
            if (i % 3 === 0 && this.decorations.indoorSpots.length > 0) {
              let bestSpot: IndoorSpot | null = null;
              let bestSpotDist = 110;
              for (const sp of this.decorations.indoorSpots) {
                const ds = Math.hypot(sp.x - bot.x, sp.z - bot.z);
                const dz = Math.hypot(sp.x - this.zoneX, sp.z - this.zoneZ);
                if (ds < bestSpotDist && dz < this.zoneRadius * 0.92) {
                  bestSpotDist = ds;
                  bestSpot = sp;
                }
              }
              if (bestSpot) {
                bot.campSpot = bestSpot;
                bot.campTimerSec = 22 + (i % 15);
              }
            }
          }
          continue;
        }

        if (bot.knocked) {
          const dZoneKnocked = Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ);
          const bleedMult = dZoneKnocked > this.zoneRadius + 0.5 ? 2.2 : 1.0;
          bot.bleedHp = Math.max(0, (Number.isFinite(bot.bleedHp) ? bot.bleedHp : 0) - 5.5 * bleedMult * dt);
          if (bot.bleedHp <= 0) {
            this.eliminateOfflineBot(
              bot,
              bot.lastAttackerWeapon ?? 'Bleedout',
              false,
              Boolean(bot.lastAttackerIsPlayer),
              bot.lastAttackerBot
            );
          }
          continue;
        }

        const isMate = bot.teamId === this.localTeamId;

        if (this.matchPhase === 'warmup') {
          // Warmup island casual patrol around Sujanpur Chaugan with clear personal-space bubble around player
          if (Math.hypot(bot.targetX - bot.x, bot.targetZ - bot.z) < 3) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 10 + Math.random() * 22;
            bot.targetX = Math.cos(ang) * dist;
            bot.targetZ = -12 + Math.sin(ang) * dist;
          }
          let dxw = bot.targetX - bot.x;
          let dzw = bot.targetZ - bot.z;
          const pDist = Math.hypot(bot.x - this.px, bot.z - this.pz);
          if (pDist < 2.8) {
            const awayX = bot.x - this.px;
            const awayZ = bot.z - this.pz;
            const awayLen = Math.hypot(awayX, awayZ) || 1;
            dxw = awayX / awayLen;
            dzw = awayZ / awayLen;
            bot.targetX = bot.x + dxw * 8;
            bot.targetZ = bot.z + dzw * 8;
          }
          const dw = Math.hypot(dxw, dzw) || 1;
          const rw = this.resolveEntityCollisions(
            bot.x + (dxw / dw) * 3.8 * dt,
            bot.z + (dzw / dw) * 3.8 * dt,
            bot.y,
            0.55
          );
          bot.x = rw.x;
          bot.z = rw.z;
          bot.y = this.walkSurfaceHeightAt(bot.x, bot.z, bot.y);
          bot.yaw = Math.atan2(dxw, dzw);
          continue;
        }
        if (this.matchPhase === 'boarding') {
          continue;
        }

        const endgameAggro = this.aliveCount <= 14 || this.zoneClockSec >= 540 || this.matchElapsedSec >= 540;
        if (endgameAggro && bot.campSpot) {
          bot.campSpot = null;
          bot.posture = 'stand';
        }
        bot.healCdSec = Math.max(0, (bot.healCdSec ?? 0) - dt);
        if (!endgameAggro && bot.hp < 50 && bot.healCdSec <= 0) {
          bot.healCdSec = 18;
          bot.hp = Math.min(82, bot.hp + 30);
        }
        const dZone = Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ);
        if (dZone > this.zoneRadius + 0.5) {
          bot.zoneDmgAccum += dt;
          if (bot.zoneDmgAccum >= 1.0) {
            bot.zoneDmgAccum -= 1.0;
            const lateBoost =
              (this.zoneClockSec >= 795 ? 10 : 0) +
              (this.suddenDeathTimerSec > 0 ? 14 + Math.floor(this.suddenDeathTimerSec * 2) : 0) +
              (this.zoneRadius <= 0.25 ? 18 + Math.floor(this.zeroZoneTimerSec * 2.6) : 0);
            const zoneDmg = Math.max(endgameAggro ? 10 : 2, Math.round(zoneCfg.dpsOutside + lateBoost));
            this.damageOfflineBot(bot, zoneDmg, `Zone ${zoneCfg.stage}`, false, false);
            if (!bot.alive || this.mode !== 'playing') continue;
          }
        } else {
          bot.zoneDmgAccum = 0;
        }

        const dpX = this.px - bot.x;
        const dpZ = this.pz - bot.z;
        const dPlayerSq = dpX * dpX + dpZ * dpZ;
        const dPlayer = Math.sqrt(dPlayerSq);
        // Time-slice expensive enemy/LOS scans for distant bots when many bots are alive
        const scanMask = endgameAggro ? 1 : dPlayerSq > 110 * 110 ? 7 : dPlayerSq > 55 * 55 ? 3 : 1;
        const doFullSense = (i & scanMask) === (this.botAiTick & scanMask);
        let botHasTargetLos = false;
        let combatTargetX = 0;
        let combatTargetZ = 0;
        let combatDist = 0;
        let hasCombatTarget = false;

        if (isMate) {
          if (this.knocked && this.alive) {
            bot.targetX = this.px;
            bot.targetZ = this.pz;
            if (dPlayer < 2.6) {
              this.reviveProgress = Math.min(1, this.reviveProgress + dt / 2.8);
              if (this.reviveProgress >= 1) {
                this.reviveProgress = 0;
                this.knocked = false;
                this.hp = 40;
                this.bleedHp = 100;
                this.localRig.setKnockState(false);
                gameAudio.playRevive();
              }
            }
          } else {
            let nearestEnemy: LocalBotState | null = null;
            let nearestED = endgameAggro ? 340 : 62;
            const cachedMateTarget = bot.cachedEnemyId ? botsById.get(bot.cachedEnemyId) : undefined;
            if (!doFullSense && cachedMateTarget && cachedMateTarget.alive && !cachedMateTarget.inPlane && !cachedMateTarget.freefalling && !cachedMateTarget.parachuting) {
              nearestEnemy = cachedMateTarget;
              nearestED = Math.hypot(cachedMateTarget.x - bot.x, cachedMateTarget.z - bot.z);
            } else {
              let nearestEDSq = nearestED * nearestED;
              for (let j = 0; j < this.offlineBots.length; j++) {
                const other = this.offlineBots[j];
                if (!other.alive || other.inPlane || other.freefalling || other.parachuting || other.teamId === this.localTeamId) continue;
                const ex = other.x - bot.x;
                const ez = other.z - bot.z;
                const edSq = ex * ex + ez * ez;
                if (edSq < nearestEDSq) {
                  nearestEDSq = edSq;
                  nearestEnemy = other;
                }
              }
              nearestED = nearestEnemy ? Math.sqrt(nearestEDSq) : nearestED;
              bot.cachedEnemyId = nearestEnemy?.id ?? null;
            }
            if (dZone > this.zoneRadius * 0.72) {
              bot.targetX = this.zoneX;
              bot.targetZ = this.zoneZ;
            } else if (endgameAggro && nearestEnemy) {
              bot.targetX = nearestEnemy.x;
              bot.targetZ = nearestEnemy.z;
            } else if (!this.inPlane && !this.freefalling && !this.parachuting && dPlayer > 16) {
              bot.targetX = this.px + Math.cos(i) * 6;
              bot.targetZ = this.pz + Math.sin(i) * 6;
            } else if (nearestEnemy) {
              bot.targetX = nearestEnemy.x;
              bot.targetZ = nearestEnemy.z;
            }
            const mateEngageRange = endgameAggro ? 90 : 68;
            if (nearestEnemy && nearestED < mateEngageRange) {
              if (doFullSense) {
                bot.cachedHasLos = this.hasLineOfSight(bot.x, bot.y + 1.45, bot.z, nearestEnemy.x, nearestEnemy.y + 1.2, nearestEnemy.z);
              }
            } else {
              bot.cachedHasLos = false;
            }
            botHasTargetLos = Boolean(bot.cachedHasLos);
            if (nearestEnemy && nearestED < mateEngageRange && botHasTargetLos) {
              combatTargetX = nearestEnemy.x;
              combatTargetZ = nearestEnemy.z;
              combatDist = nearestED;
              hasCombatTarget = true;
              bot.yaw = Math.atan2(nearestEnemy.x - bot.x, nearestEnemy.z - bot.z);
              bot.fireCooldownMs -= dt * 1000;
              if (bot.fireCooldownMs <= 0) {
                const botSpec = WEAPON_SPECS[bot.weapon] ?? WEAPON_SPECS[ALL_WEAPON_IDS[0]];
                bot.fireCooldownMs = Math.max(420, botSpec.fireRateMs * 3.8 + Math.random() * 480);
                const aimLen = Math.hypot(nearestEnemy.x - bot.x, nearestEnemy.y - bot.y, nearestEnemy.z - bot.z) || 1;
                if (dPlayer < 75) {
                  this.spawnTracer(
                    bot.x,
                    bot.y + 1.45,
                    bot.z,
                    (nearestEnemy.x - bot.x) / aimLen,
                    (nearestEnemy.y - bot.y) / aimLen,
                    (nearestEnemy.z - bot.z) / aimLen,
                    aimLen
                  );
                }
                if (Math.random() < 0.4) {
                  const isBotHead = Math.random() < 0.14;
                  const res = resolveCombatDamage({
                    weaponDamage: botSpec.damage,
                    category: botSpec.category,
                    isHeadshot: isBotHead,
                    distanceM: nearestED,
                    weaponRange: botSpec.range,
                    knocked: nearestEnemy.knocked,
                    vestLevel: nearestEnemy.vestLevel ?? 0,
                    vestHp: nearestEnemy.armor,
                    helmetLevel: nearestEnemy.helmetLevel ?? 0,
                    helmetHp: nearestEnemy.helmetHp ?? 0,
                  });
                  nearestEnemy.vestLevel = res.nextVestLevel;
                  nearestEnemy.armor = res.nextVestHp;
                  nearestEnemy.helmetLevel = res.nextHelmetLevel;
                  nearestEnemy.helmetHp = res.nextHelmetHp;
                  this.damageOfflineBot(nearestEnemy, res.hpDamage, botSpec.name, isBotHead, false, bot);
                }
              }
            }
          }
        } else {
          // Enemy bot logic: endgame convergence + indoor/tower camping + time-sliced strict wall LOS
          let nearestBotEnemy: LocalBotState | null = null;
          let nearestBotDist = endgameAggro ? 360 : 68;
          const cachedTarget = bot.cachedEnemyId ? botsById.get(bot.cachedEnemyId) : undefined;
          if (!doFullSense && cachedTarget && cachedTarget.alive && !cachedTarget.inPlane && !cachedTarget.freefalling && !cachedTarget.parachuting && cachedTarget.teamId !== bot.teamId) {
            nearestBotEnemy = cachedTarget;
            nearestBotDist = Math.hypot(cachedTarget.x - bot.x, cachedTarget.z - bot.z);
          } else {
            let nearestBotDistSq = nearestBotDist * nearestBotDist;
            for (let j = 0; j < this.offlineBots.length; j++) {
              const other = this.offlineBots[j];
              if (!other.alive || other.inPlane || other.freefalling || other.parachuting || other.id === bot.id || other.teamId === bot.teamId) {
                continue;
              }
              const ex = other.x - bot.x;
              const ez = other.z - bot.z;
              const edSq = ex * ex + ez * ez;
              if (edSq < nearestBotDistSq) {
                nearestBotDistSq = edSq;
                nearestBotEnemy = other;
              }
            }
            nearestBotDist = nearestBotEnemy ? Math.sqrt(nearestBotDistSq) : nearestBotDist;
            bot.cachedEnemyId = nearestBotEnemy?.id ?? null;
          }

          const playerTargetable = !this.inPlane && !this.freefalling && !this.parachuting && this.alive;
          const playerRange = endgameAggro ? 360 : 75;

          if (bot.campSpot) {
            const spotZoneDist = Math.hypot(bot.campSpot.x - this.zoneX, bot.campSpot.z - this.zoneZ);
            bot.campTimerSec = Math.max(0, (bot.campTimerSec ?? 0) - dt);
            if (spotZoneDist > this.zoneRadius * 0.9 || bot.campTimerSec <= 0) {
              bot.campSpot = null;
              bot.posture = 'stand';
            }
          }

          if (dZone > this.zoneRadius * 0.65) {
            bot.campSpot = null;
            bot.posture = 'stand';
            bot.targetX = this.zoneX + (Math.random() - 0.5) * Math.max(10, this.zoneRadius * 0.36);
            bot.targetZ = this.zoneZ + (Math.random() - 0.5) * Math.max(10, this.zoneRadius * 0.36);
          } else if (playerTargetable && dPlayer < 18 && (!nearestBotEnemy || dPlayer <= nearestBotDist)) {
            bot.targetX = this.px;
            bot.targetZ = this.pz;
            bot.posture = 'stand';
          } else if (bot.campSpot && !endgameAggro) {
            bot.targetX = bot.campSpot.x;
            bot.targetZ = bot.campSpot.z;
            bot.posture =
              Math.hypot(bot.campSpot.x - bot.x, bot.campSpot.z - bot.z) < 2.2 ? 'crouch' : 'stand';
          } else if (playerTargetable && dPlayer < playerRange && (!nearestBotEnemy || dPlayer <= nearestBotDist)) {
            bot.targetX = this.px;
            bot.targetZ = this.pz;
            bot.posture = 'stand';
          } else if (nearestBotEnemy) {
            bot.targetX = nearestBotEnemy.x;
            bot.targetZ = nearestBotEnemy.z;
            bot.posture = 'stand';
          } else if (endgameAggro) {
            bot.targetX = this.zoneX + Math.cos(i * 1.7) * Math.max(8, this.zoneRadius * 0.42);
            bot.targetZ = this.zoneZ + Math.sin(i * 1.7) * Math.max(8, this.zoneRadius * 0.42);
            bot.posture = 'stand';
          } else if (Math.hypot(bot.targetX - bot.x, bot.targetZ - bot.z) < 5) {
            bot.targetX = Math.max(-235, Math.min(235, bot.x + (Math.random() - 0.5) * 65));
            bot.targetZ = Math.max(-235, Math.min(235, bot.z + (Math.random() - 0.5) * 65));
          }

          // Enemy bots loot nearby unclaimed Death Boxes, Vests, Helmets & Meds (staggered + squared dist)
          const allowEndgameHealLoot = !(endgameAggro && this.zoneRadius <= 28);
          const wantsLoot =
            (bot.vestLevel ?? 0) < 3 ||
            (bot.helmetLevel ?? 0) < 3 ||
            (allowEndgameHealLoot && bot.hp < 85);
          if (wantsLoot && ((i + this.botAiTick) & 7) === 0) {
            for (const item of this.lootMeshes.values()) {
              if (item.data.claimed) continue;
              const ldx = item.data.x - bot.x;
              const ldz = item.data.z - bot.z;
              if (ldx * ldx + ldz * ldz >= 5.76) continue;
              const lk = item.data.kind;
              if (lk === 'death_box') {
                this.markLootClaimed(item.data.id);
                const dBoost = item.data.deathLoot?.armorBoost ?? 30;
                bot.vestLevel = Math.max(bot.vestLevel ?? 0, dBoost >= 50 ? 2 : 1);
                bot.armor = Math.min(100, bot.armor + dBoost);
                if (allowEndgameHealLoot) bot.hp = Math.min(100, bot.hp + 25);
                if (item.data.deathLoot?.weapon && WEAPON_SPECS[item.data.deathLoot.weapon]) {
                  bot.weapon = item.data.deathLoot.weapon;
                }
                break;
              }
              if ((lk === 'vest1' || lk === 'vest2' || lk === 'vest3' || lk === 'armor') && (bot.vestLevel ?? 0) < (lk === 'vest3' ? 3 : lk === 'vest2' ? 2 : 1)) {
                const vl = lk === 'vest3' ? 3 : lk === 'vest2' ? 2 : lk === 'vest1' ? 1 : 2;
                this.markLootClaimed(item.data.id);
                bot.vestLevel = vl;
                bot.armor = vl === 1 ? 40 : vl === 2 ? 75 : 100;
                break;
              }
              if ((lk === 'helmet1' || lk === 'helmet2' || lk === 'helmet3' || lk === 'helmet') && (bot.helmetLevel ?? 0) < (lk === 'helmet3' ? 3 : lk === 'helmet2' ? 2 : 1)) {
                const hl = lk === 'helmet3' ? 3 : lk === 'helmet2' ? 2 : lk === 'helmet1' ? 1 : 2;
                this.markLootClaimed(item.data.id);
                bot.helmetLevel = hl;
                bot.helmetHp = hl === 1 ? 40 : hl === 2 ? 75 : 100;
                break;
              }
              if (allowEndgameHealLoot && (lk === 'medkit' || lk === 'firstaid') && bot.hp < 85) {
                this.markLootClaimed(item.data.id);
                bot.hp = lk === 'medkit' ? 100 : Math.max(bot.hp, 75);
                break;
              }
            }
          }

          const engageRange = endgameAggro ? 92 : 64;
          const canCheckPlayer =
            playerTargetable &&
            dPlayer < engageRange &&
            (!nearestBotEnemy || dPlayer <= nearestBotDist + 8);
          if (canCheckPlayer) {
            if (doFullSense) {
              bot.cachedPlayerLos = this.hasLineOfSight(bot.x, bot.y + 1.45, bot.z, this.px, this.py + 1.25, this.pz);
            }
          } else {
            bot.cachedPlayerLos = false;
          }
          const canCheckBot = Boolean(nearestBotEnemy && nearestBotDist < engageRange && !bot.cachedPlayerLos);
          if (canCheckBot && nearestBotEnemy) {
            if (doFullSense) {
              bot.cachedHasLos = this.hasLineOfSight(bot.x, bot.y + 1.45, bot.z, nearestBotEnemy.x, nearestBotEnemy.y + 1.2, nearestBotEnemy.z);
            }
          } else if (!canCheckBot) {
            bot.cachedHasLos = false;
          }
          botHasTargetLos = Boolean(bot.cachedPlayerLos || bot.cachedHasLos);

          if (canCheckPlayer && bot.cachedPlayerLos) {
            combatTargetX = this.px;
            combatTargetZ = this.pz;
            combatDist = dPlayer;
            hasCombatTarget = true;
            const tier = getMatchTierForLevel(this.localLevel);
            const botSpec = WEAPON_SPECS[bot.weapon] ?? WEAPON_SPECS[ALL_WEAPON_IDS[0]];
            bot.fireCooldownMs -= dt * 1000;
            if (bot.fireCooldownMs <= 0) {
              bot.fireCooldownMs = tier.botReactionMs + Math.random() * 640;
              const aimLen = Math.hypot(this.px - bot.x, this.py - bot.y, this.pz - bot.z) || 1;
              this.spawnTracer(
                bot.x,
                bot.y + 1.45,
                bot.z,
                (this.px - bot.x) / aimLen,
                (this.py - bot.y) / aimLen,
                (this.pz - bot.z) / aimLen,
                aimLen
              );
              this.registerGunfirePing(bot.id, bot.x, bot.z, true);
              const hitProb = this.activeVehicleId ? tier.botAccuracy * 0.55 : tier.botAccuracy;
              if (Math.random() < hitProb) {
                const isBotHead = Math.random() < (0.1 + this.localLevel * 0.0012);
                this.applyOfflineDamageToPlayer(botSpec.damage, bot.name, bot.x, bot.z, {
                  isHeadshot: isBotHead,
                  weaponCategory: botSpec.category,
                  weaponRange: botSpec.range,
                  distanceM: dPlayer,
                });
                if (!this.alive || this.mode !== 'playing') break;
              }
            }
          } else if (nearestBotEnemy && bot.cachedHasLos && nearestBotDist < engageRange) {
            combatTargetX = nearestBotEnemy.x;
            combatTargetZ = nearestBotEnemy.z;
            combatDist = nearestBotDist;
            hasCombatTarget = true;
            bot.fireCooldownMs -= dt * 1000;
            if (bot.fireCooldownMs <= 0) {
              const botSpec = WEAPON_SPECS[bot.weapon] ?? WEAPON_SPECS[ALL_WEAPON_IDS[0]];
              const earlySlow = !isTdm && this.matchElapsedSec < 180 ? 1.55 : 1.0;
              bot.fireCooldownMs = endgameAggro
                ? Math.max(480, botSpec.fireRateMs * 3.4 + Math.random() * 360)
                : Math.max(720, (botSpec.fireRateMs * 5.6 + Math.random() * 680) * earlySlow);
              const aimLen = Math.hypot(nearestBotEnemy.x - bot.x, nearestBotEnemy.y - bot.y, nearestBotEnemy.z - bot.z) || 1;
              if (dPlayer < 75) {
                this.spawnTracer(
                  bot.x,
                  bot.y + 1.45,
                  bot.z,
                  (nearestBotEnemy.x - bot.x) / aimLen,
                  (nearestBotEnemy.y - bot.y) / aimLen,
                  (nearestBotEnemy.z - bot.z) / aimLen,
                  aimLen
                );
                this.registerGunfirePing(bot.id, bot.x, bot.z, true);
              }
              const botVsBotHitChance = endgameAggro
                ? 0.58
                : !isTdm && this.matchElapsedSec < 180
                ? 0.14
                : 0.24;
              if (Math.random() < botVsBotHitChance) {
                const isBotHead = Math.random() < 0.14;
                const res = resolveCombatDamage({
                  weaponDamage: botSpec.damage,
                  category: botSpec.category,
                  isHeadshot: isBotHead,
                  distanceM: nearestBotDist,
                  weaponRange: botSpec.range,
                  knocked: nearestBotEnemy.knocked,
                  vestLevel: nearestBotEnemy.vestLevel ?? 0,
                  vestHp: nearestBotEnemy.armor,
                  helmetLevel: nearestBotEnemy.helmetLevel ?? 0,
                  helmetHp: nearestBotEnemy.helmetHp ?? 0,
                });
                nearestBotEnemy.vestLevel = res.nextVestLevel;
                nearestBotEnemy.armor = res.nextVestHp;
                nearestBotEnemy.helmetLevel = res.nextHelmetLevel;
                nearestBotEnemy.helmetHp = res.nextHelmetHp;
                this.damageOfflineBot(nearestBotEnemy, res.hpDamage, botSpec.name, isBotHead, false, bot);
                if (this.mode !== 'playing') break;
              }
            }
          }
        }

        // Auto-open nearby closed house/warehouse doors (2-way away from bot, squared dist, staggered)
        if (((i + this.botAiTick) & 1) === 0) {
          for (let di = 0; di < this.doors.length; di++) {
            const d = this.doors[di];
            if (d.open) continue;
            const ddx = d.doorX - bot.x;
            const ddz = d.doorZ - bot.z;
            if (ddx * ddx + ddz * ddz < 6.76 && Math.abs(bot.y - (d.doorY - 1.2)) < 3.0) {
              d.open = true;
              const dot = (bot.x - d.doorX) * d.localPlusZX + (bot.z - d.doorZ) * d.localPlusZZ;
              d.openYaw = dot >= 0 ? Math.PI * 0.56 : -Math.PI * 0.56;
            }
          }
        }

        const dx = bot.targetX - bot.x;
        const dz = bot.targetZ - bot.z;
        const dist = Math.hypot(dx, dz) || 1;
        if (dist > 1.8) {
          const speed = endgameAggro ? 6.4 : 4.9;
          let dirX = dx / dist;
          let dirZ = dz / dist;
          let vaulted = false;
          if (bot.stuckSec > 0.35) {
            const botVault = findVaultableWindowAhead(this.colliders, bot.x, bot.y, bot.z, dirX, dirZ);
            if (botVault) {
              const safeBV = this.resolveEntityCollisions(botVault.crossX, botVault.crossZ, botVault.crossY, 0.56);
              if (Math.hypot(safeBV.x - botVault.crossX, safeBV.z - botVault.crossZ) < 0.25) {
                bot.x = safeBV.x;
                bot.z = safeBV.z;
                bot.y = this.walkSurfaceHeightAt(bot.x, bot.z, botVault.crossY);
                bot.stuckSec = 0;
                vaulted = true;
              }
            }
          }
          if (!vaulted) {
            if (bot.stuckSec > 0.25) {
              const sideSign = i % 2 === 0 ? 1 : -1;
              const detourAng = sideSign * (1.25 + (Math.floor(this.elapsedSec * 0.6 + i) % 2) * 0.55);
              const cD = Math.cos(detourAng);
              const sD = Math.sin(detourAng);
              const rxD = dirX * cD - dirZ * sD;
              const rzD = dirX * sD + dirZ * cD;
              dirX = rxD;
              dirZ = rzD;
            }
            const prevX = bot.x;
            const prevZ = bot.z;
            const resolvedBot = this.moveWithCollisions(bot.x, bot.z, dirX * speed * dt, dirZ * speed * dt, bot.y, 0.55);
            const moved = Math.hypot(resolvedBot.x - prevX, resolvedBot.z - prevZ);
            const rescueThreshold = endgameAggro && noElimSec >= 18 ? 1.25 : 1.9;
            if (moved < speed * dt * 0.35) {
              bot.stuckSec = Math.min(3.0, bot.stuckSec + dt);
              if (bot.stuckSec >= rescueThreshold) {
                const safeRescue = findOpenRescuePosition(
                  this.colliders,
                  this.floorPads,
                  isDoorOpenFn,
                  bot.x,
                  bot.z,
                  this.zoneX,
                  this.zoneZ,
                  surfaceHeightAt,
                  0.58,
                  i + Math.floor(this.matchElapsedSec)
                );
                bot.x = safeRescue.x;
                bot.z = safeRescue.z;
                bot.y = safeRescue.y;
                bot.campSpot = null;
                bot.stuckSec = 0;
              } else {
                bot.x = resolvedBot.x;
                bot.z = resolvedBot.z;
                bot.y = this.walkSurfaceHeightAt(bot.x, bot.z, bot.y);
              }
            } else {
              bot.stuckSec = Math.max(0, bot.stuckSec - dt * 1.4);
              bot.x = resolvedBot.x;
              bot.z = resolvedBot.z;
              bot.y = this.walkSurfaceHeightAt(bot.x, bot.z, bot.y);
            }
          }
          const outsideZone =
            Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ) > this.zoneRadius;
          if (hasCombatTarget && !(isMate && this.knocked) && !outsideZone) {
            // Subtle BGMI-style tactical strafing & mid-range crouch-shooting while engaging LOS target
            const toTX = combatTargetX - bot.x;
            const toTZ = combatTargetZ - bot.z;
            const toLen = Math.hypot(toTX, toTZ) || 1;
            if (combatDist >= 6 && combatDist <= 42) {
              const strafeSign = Math.sin(this.elapsedSec * 1.45 + i * 1.7) >= 0 ? 1 : -1;
              const perpX = (-toTZ / toLen) * strafeSign;
              const perpZ = (toTX / toLen) * strafeSign;
              const strafeStep = 2.6 * dt;
              const strafeRes = this.moveWithCollisions(bot.x, bot.z, perpX * strafeStep, perpZ * strafeStep, bot.y, 0.55);
              bot.x = strafeRes.x;
              bot.z = strafeRes.z;
              bot.y = this.walkSurfaceHeightAt(bot.x, bot.z, bot.y);
            }
            if (combatDist >= 18 && combatDist <= 42 && Math.sin(this.elapsedSec * 0.9 + i * 2.1) > 0.35) {
              bot.posture = 'crouch';
            }
            bot.yaw = Math.atan2(toTX, toTZ);
          } else if (isMate ? !this.knocked : true) {
            bot.yaw = Math.atan2(dx, dz);
          }
        } else if (endgameAggro && !botHasTargetLos && !(isMate && this.knocked)) {
          // Bot is at target XZ (e.g. different house floor or opposite side of a thin wall) without LOS
          bot.stuckSec = Math.min(3.0, bot.stuckSec + dt);
          if (bot.stuckSec >= 1.6) {
            const safeRescue = findOpenRescuePosition(
              this.colliders,
              this.floorPads,
              isDoorOpenFn,
              this.aliveCount <= 8 ? this.zoneX : bot.x,
              this.aliveCount <= 8 ? this.zoneZ : bot.z,
              this.zoneX,
              this.zoneZ,
              surfaceHeightAt,
              0.58,
              i + Math.floor(this.matchElapsedSec)
            );
            bot.x = safeRescue.x;
            bot.z = safeRescue.z;
            bot.y = safeRescue.y;
            bot.stuckSec = 0;
          }
        }
        } catch (botErr) {
          console.error('Bot AI tick recovered:', bot.id, botErr);
          bot.stuckSec = 0;
        }
      }

      this.resolveActorSeparation();
      this.recomputeOfflineAliveAndWin();
    } else {
      this.resolveActorSeparation();
    }

    this.updateDynamicRigPool(dt);
    this.updateAirDrops(dt);
    this.radarSyncAccum += dt;
    if (this.radarSyncAccum >= 0.1) {
      this.radarSyncAccum = 0;
      this.updateSpatialFootstepsAndRadar();
    }

    if (this.damageFlashSec > 0) {
      this.damageFlashSec = Math.max(0, this.damageFlashSec - dt);
    }

    // Blue Zone, White Next Safe Zone, & Red Bombing Zone Cylinders
    this.zoneMesh.position.set(this.zoneX, 45, this.zoneZ);
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
    this.nextZoneMesh.visible = this.matchPhase === 'plane';
    this.nextZoneMesh.position.set(this.nextZoneX, 8, this.nextZoneZ);
    this.nextZoneMesh.scale.set(this.nextZoneRadius, 1, this.nextZoneRadius);
    this.redZoneMesh.visible = this.redZone.active;
    if (this.redZone.active) {
      this.redZoneMesh.position.set(this.redZone.x, 30, this.redZone.z);
      this.redZoneMesh.scale.set(this.redZone.radius, 1, this.redZone.radius);
      (this.redZoneMesh.material as THREE.MeshBasicMaterial).opacity =
        0.18 + Math.abs(Math.sin(this.elapsedSec * 4)) * 0.14;
    }

    // Tracers, Sparks, Blood Splatter, Dust Puffs & Kill Shockwaves
    for (const tr of this.tracers) {
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
      }
    }
    for (const sp of this.sparks) {
      if (!sp.active) continue;
      sp.life -= dt;
      sp.vel.y -= 18 * dt;
      sp.sprite.position.addScaledVector(sp.vel, dt);
      (sp.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, sp.life / sp.maxLife);
      if (sp.life <= 0) {
        sp.active = false;
        sp.sprite.visible = false;
      }
    }
    for (const bs of this.bloodSparks) {
      if (!bs.active) continue;
      bs.life -= dt;
      bs.vel.y -= 17 * dt;
      bs.mesh.position.addScaledVector(bs.vel, dt);
      if (bs.life <= 0) {
        bs.active = false;
        bs.mesh.visible = false;
      }
    }
    for (let i = 0; i < this.dustPuffs.length; i++) {
      const p = this.dustPuffs[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const prog = 1 - p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vx *= Math.pow(0.45, dt);
      p.vz *= Math.pow(0.45, dt);
      const sc = p.baseScale * (0.45 + Math.min(1, prog * 2.2) * 0.72);
      p.sprite.scale.set(sc, sc, 1);
      const fadeIn = Math.min(1, prog / 0.14);
      const fadeOut = Math.min(1, p.life / Math.max(0.4, p.maxLife * 0.25));
      (p.sprite.material as THREE.SpriteMaterial).opacity = p.maxOpacity * fadeIn * fadeOut;
    }
    for (let i = this.killWaves.length - 1; i >= 0; i--) {
      const w = this.killWaves[i];
      w.life -= dt;
      const p = 1 - w.life / w.maxLife;
      const cs = 1.6 * (1 + p * 1.4);
      w.core.scale.set(cs, cs, 1);
      (w.core.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.9 * (1 - p));
      const rs = 1 + p * 3.8;
      w.ring.scale.set(rs, rs, 1);
      (w.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p));
      if (w.life <= 0) {
        this.disposeGroupResources(w.group);
        this.killWaves.splice(i, 1);
      }
    }

    // Camera Follow (FPP / TPP / C-130 Cargo Plane Orbit / Freefall / Parachute / Posture + Peek Lean)
    const spec = WEAPON_SPECS[this.weapon];
    const selectedScopeSpec = SCOPE_MAGNIFICATIONS.find((s) => s.id === this.activeScope);
    const scopeFov = this.cantedActive
      ? 48
      : selectedScopeSpec
      ? selectedScopeSpec.fov
      : this.hasScope4x
      ? Math.max(15, spec.scopeZoom * 0.62)
      : spec.scopeZoom;
    const isFppGround =
      this.perspective === 'fpp' &&
      !this.inPlane &&
      !this.freefalling &&
      !this.parachuting &&
      !this.activeVehicleId;
    const targetFov = this.inPlane
      ? 68
      : this.freefalling
      ? THREE.MathUtils.lerp(68, 78, this.freefallDiveFactor)
      : this.parachuting
      ? 64
      : this.scoped
      ? scopeFov
      : this.activeVehicleId
      ? 68
      : isFppGround
      ? 72
      : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const camDist = this.inPlane
      ? this.matchPhase === 'boarding'
        ? 19
        : 23
      : this.freefalling
      ? THREE.MathUtils.lerp(8.2, 6.8, this.freefallDiveFactor)
      : this.parachuting
      ? 7.2
      : this.activeVehicleId
      ? 7.8
      : isFppGround
      ? 0.12
      : this.scoped
      ? 1.15
      : 4.2;
    const camRightOffset =
      this.inPlane || this.activeVehicleId
        ? 0
        : isFppGround
        ? this.peekLean * 0.44
        : this.scoped
        ? this.peekLean < 0
          ? THREE.MathUtils.lerp(0.52, -0.92, -this.peekLean)
          : 0.52 + this.peekLean * 0.56
        : this.peekLean < 0
        ? THREE.MathUtils.lerp(0.74, -1.16, -this.peekLean)
        : 0.74 + this.peekLean * 0.68;
    const camHeight = this.inPlane
      ? 5.5
      : this.freefalling
      ? 2.8
      : this.parachuting
      ? 3.2
      : this.knocked
      ? 1.15
      : this.activeVehicleId
      ? 3.1
      : this.posture === 'prone'
      ? isFppGround
        ? 0.44
        : 0.68
      : this.vaultState
      ? isFppGround
        ? 0.90
        : 1.08
      : this.posture === 'crouch'
      ? isFppGround
        ? 1.04
        : 1.24
      : (isFppGround ? 1.56 : 1.78) - Math.abs(this.peekLean) * 0.14;

    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.25;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.25;

    if (this.recalledNoticeTimerSec > 0) {
      this.recalledNoticeTimerSec = Math.max(0, this.recalledNoticeTimerSec - dt);
      if (this.recalledNoticeTimerSec <= 0) this.recalledNotice = null;
    }

    // Animate Recall Towers (bright cyan when ready, muted amber on cooldown)
    for (const t of this.recallTowers) {
      const rig = this.recallTowerRigs.get(t.id);
      if (!rig || !rig.group.visible) continue;
      rig.core.rotation.y += dt * (t.ready ? 1.6 : 0.4);
      rig.core.position.y = 8.9 + Math.sin(this.elapsedSec * 2.5) * 0.28;
      rig.ring.rotation.z += dt * 0.9;
      const isReady = t.ready && this.recallWindowOpen;
      const targetColor = isReady ? 0x38bdf8 : 0xf59e0b;
      rig.mat.color.setHex(targetColor);
      rig.mat.emissive.setHex(isReady ? 0x0ea5e9 : 0xb45309);
      rig.beam.visible = isReady;
      if (isReady) {
        rig.beamMat.opacity = this.deadRecallableTeammatesCount > 0 ? 0.34 : 0.14;
      }
    }

    const spectateTarget = this.spectating
      ? this.getAliveSpectateTargets().find((m) => m.id === this.spectateTargetId) ??
        this.getAliveSpectateTargets()[0] ??
        null
      : null;

    const anchorX = spectateTarget ? spectateTarget.x : this.inPlane ? this.planeRenderX : this.px;
    const anchorY = spectateTarget
      ? spectateTarget.y
      : this.inPlane
      ? this.planeY
      : this.activeVehicleId
      ? this.py
      : this.visualPy;
    const anchorZ = spectateTarget ? spectateTarget.z : this.inPlane ? this.planeRenderZ : this.pz;

    const effCamDist = spectateTarget ? 5.6 : camDist;
    const effCamHeight = spectateTarget ? 2.1 : camHeight;

    let desiredCamX =
      anchorX + sinY * effCamDist * Math.cos(this.pitch) + cosY * (spectateTarget ? 0 : camRightOffset) + shakeX;
    let desiredCamZ =
      anchorZ + cosY * effCamDist * Math.cos(this.pitch) - sinY * (spectateTarget ? 0 : camRightOffset);
    let desiredCamY = anchorY + effCamHeight - Math.sin(this.pitch) * effCamDist + shakeY;

    // Peek & shoulder camera raycast anti-clip clamp against OBB + AABB walls/rocks BEFORE floor clamp
    if (!this.inPlane && !this.freefalling && !this.parachuting && !isFppGround) {
      const headX = anchorX + cosY * (this.peekLean * 0.34);
      const headY = anchorY + camHeight;
      const headZ = anchorZ - sinY * (this.peekLean * 0.34);
      const cdx = desiredCamX - headX;
      const cdy = desiredCamY - headY;
      const cdz = desiredCamZ - headZ;
      const cLen = Math.hypot(cdx, cdy, cdz);
      if (cLen > 0.25) {
        const hitDist = this.raycastWorldObstacle(headX, headY, headZ, cdx / cLen, cdy / cLen, cdz / cLen, cLen);
        if (hitDist < cLen) {
          const minCamClearance = this.scoped ? 0.14 : 0.18;
          const safeRatio = Math.max(Math.min(0.95, minCamClearance / cLen), (hitDist - 0.24) / cLen);
          desiredCamX = headX + cdx * safeRatio;
          desiredCamY = headY + cdy * safeRatio;
          desiredCamZ = headZ + cdz * safeRatio;
        }
      }
    }
    const minCamSurfaceY =
      this.walkSurfaceHeightAt(
        desiredCamX,
        desiredCamZ,
        this.inPlane || this.freefalling || this.parachuting ? undefined : anchorY
      ) + 0.25;
    if (desiredCamY < minCamSurfaceY) {
      desiredCamY = minCamSurfaceY;
    }

    if (this.matchPhase === 'boarding') {
      const runwayY = Math.max(AIRSTRIP_ELEVATION, this.walkSurfaceHeightAt(AIRSTRIP_CENTER_X, AIRSTRIP_PLANE_Z));
      const bProg = THREE.MathUtils.clamp(1 - this.phaseTimerSec / BOARDING_SEC, 0, 1);
      if (bProg < 0.50) {
        const bCamX = AIRSTRIP_CENTER_X + 8.6;
        const bCamY = runwayY + 3.4;
        const bCamZ = AIRSTRIP_PLANE_Z - 14.8;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, bCamX, 10, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, bCamY, 10, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, bCamZ, 10, dt);
        this.camera.lookAt(AIRSTRIP_CENTER_X, runwayY + 1.55, AIRSTRIP_PLANE_Z - 6.8);
      } else {
        const tCamX = AIRSTRIP_CENTER_X + 16.8;
        const tCamY = runwayY + 4.0 + Math.max(0, this.planeY - (runwayY + 2.05)) * 0.72;
        const tCamZ = this.planeRenderZ - 16.5;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, tCamX, 9, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, tCamY, 9, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, tCamZ, 9, dt);
        this.camera.lookAt(AIRSTRIP_CENTER_X, this.planeY + 1.2, this.planeRenderZ + 4.0);
      }
    } else if (this.inPlane) {
      const planeCamLambda = this.planeApproachFactor < 0.99 ? 6.5 : 14;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, planeCamLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, planeCamLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, planeCamLambda, dt);
      this.camera.lookAt(anchorX, anchorY + 1.2, anchorZ);
    } else {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 18, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 18, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 18, dt);
      const lookDist = 35;
      this.camera.lookAt(
        anchorX - sinY * lookDist * Math.cos(this.pitch) + cosY * (this.peekLean * 0.65),
        anchorY +
          (this.activeVehicleId
            ? 1.4
            : this.knocked
            ? 0.9
            : this.posture === 'prone'
            ? 0.55
            : this.posture === 'crouch'
            ? 1.1
            : 1.55) +
          Math.sin(this.pitch) * lookDist,
        anchorZ - cosY * lookDist * Math.cos(this.pitch) - sinY * (this.peekLean * 0.65)
      );
    }

    const shadowHalf = this.sunLight.shadow.camera.right || 68;
    const texelSize = (shadowHalf * 2) / Math.max(256, this.currentShadowSize);
    const snapX = Math.round(anchorX / texelSize) * texelSize;
    const snapY = Math.round(anchorY / texelSize) * texelSize;
    const snapZ = Math.round(anchorZ / texelSize) * texelSize;
    this.sunLight.position.set(
      snapX + this.skyDirVec.x * 135,
      snapY + Math.max(48, this.skyDirVec.y * 155),
      snapZ + this.skyDirVec.z * 135
    );
    this.sunLight.target.position.set(snapX, snapY, snapZ);

    if (!this.isOffline) {
      this.netSyncAccum += dt;
      if (this.netSyncAccum >= 0.08) {
        this.syncOnlineStateNow();
      }
    }

    this.hudSyncAccum += dt;
    const hudInterval = this.isMobileDevice ? 0.14 : 0.11;
    if (this.hudSyncAccum >= hudInterval) {
      this.hudSyncAccum = 0;
      this.emitHudNow();
    }
  }

  private spawnZoneAirDrop(stage: 1 | 2 | 3 | 4): void {
    let x = THREE.MathUtils.clamp(this.nextZoneX, -230, 230);
    let z = THREE.MathUtils.clamp(this.nextZoneZ, -230, 230);
    let targetY = surfaceHeightAt(x, z);
    const minRadius = Math.max(18, this.nextZoneRadius * 0.18);
    const maxRadius = Math.max(30, this.nextZoneRadius * 0.78);
    for (let attempt = 0; attempt < 16; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = minRadius + Math.random() * (maxRadius - minRadius);
      const candX = THREE.MathUtils.clamp(this.nextZoneX + Math.cos(ang) * rad, -230, 230);
      const candZ = THREE.MathUtils.clamp(this.nextZoneZ + Math.sin(ang) * rad, -230, 230);
      const candY = surfaceHeightAt(candX, candZ);
      if (candY < 0.45) continue;
      const safe = this.resolveEntityCollisions(candX, candZ, candY, 1.4);
      if (Math.hypot(safe.x - candX, safe.z - candZ) > 0.35) continue;
      let tooClose = false;
      for (const existing of this.airDropRigs.values()) {
        if (Math.hypot(existing.state.x - candX, existing.state.z - candZ) < 65) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        x = candX;
        z = candZ;
        targetY = candY;
        break;
      }
    }
    const state: AirDropState = {
      id: `drop_z${stage}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      x,
      y: targetY + 95,
      z,
      targetY,
      landed: false,
      looted: false,
      parachuteOpen: true,
      zoneStage: stage,
    };
    const rig = createAirDropGroup(this.textures);
    rig.group.position.set(x, state.y, z);
    this.scene.add(rig.group);
    this.airDropRigs.set(state.id, { state, rig });
  }

  private syncAirDropsFromServer(list: AirDropState[]): void {
    const incomingIds = new Set(list.map((d) => d.id));
    for (const [id, entry] of this.airDropRigs.entries()) {
      if (!incomingIds.has(id)) {
        this.scene.remove(entry.rig.group);
        this.airDropRigs.delete(id);
      }
    }
    for (const item of list) {
      const existing = this.airDropRigs.get(item.id);
      if (!existing) {
        const rig = createAirDropGroup(this.textures);
        rig.group.position.set(item.x, item.y, item.z);
        rig.parachute.visible = item.parachuteOpen;
        rig.smokePlume.visible = !item.looted;
        this.scene.add(rig.group);
        this.airDropRigs.set(item.id, { state: { ...item }, rig });
      } else {
        existing.state = { ...item };
      }
    }
  }

  private updateAirDrops(dt: number): void {
    for (const entry of this.airDropRigs.values()) {
      const { state, rig } = entry;
      if (this.isOffline && !state.landed) {
        state.y = Math.max(state.targetY, state.y - 11.5 * dt);
        if (state.y <= state.targetY + 0.05) {
          state.y = state.targetY;
          state.landed = true;
          state.parachuteOpen = false;
        }
      }
      rig.group.position.set(
        state.x,
        THREE.MathUtils.damp(rig.group.position.y, state.y, 10, dt),
        state.z
      );
      rig.parachute.visible = state.parachuteOpen;
      rig.smokePlume.visible = !state.looted;
      if (rig.smokePlume.visible) {
        rig.smokePlume.rotation.y += dt * 1.4;
      }
    }
  }

  private updateSpatialFootstepsAndRadar(): void {
    if (this.mode !== 'playing' || this.inPlane || this.freefalling || this.parachuting) {
      this.nearbyFootprints = [];
      return;
    }
    const sourceActors = this.isOffline
      ? this.offlineBots
      : this.remoteActors.filter((a) => a.id !== this.localPlayerId);

    const footprints: FootprintRadarItem[] = [];
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    // Prune expired directional gunfire pings and surface active enemy gunfire directions
    for (let i = this.gunfirePings.length - 1; i >= 0; i--) {
      const gp = this.gunfirePings[i];
      if (gp.expiresAt <= this.elapsedSec) {
        this.gunfirePings.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(gp.x - this.px, gp.z - this.pz);
      if (dist >= 0.8 && dist <= 76) {
        footprints.push({
          angleRelRad: this.computeRelativeAngle(gp.x, gp.z),
          distM: Math.round(dist),
          kind: 'gunfire',
          x: gp.x,
          z: gp.z,
        });
      }
    }

    for (const actor of sourceActors) {
      if (!actor.alive || actor.inPlane || actor.freefalling || actor.parachuting || actor.teamId === this.localTeamId) {
        continue;
      }
      const dx = actor.x - this.px;
      const dz = actor.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > 44 || dist < 0.8) continue;

      const prev = this.actorFootstepTrack.get(actor.id);
      const moved = prev ? Math.hypot(actor.x - prev.x, actor.z - prev.z) : 0.25;
      if (!prev) {
        this.actorFootstepTrack.set(actor.id, { x: actor.x, z: actor.z, nextStepSec: this.elapsedSec + 0.25 });
      } else {
        prev.x = actor.x;
        prev.z = actor.z;
        if (this.elapsedSec >= prev.nextStepSec && moved > 0.05 && dist < 36) {
          const rightDot = dx * cosY + dz * -sinY;
          const pan = rightDot / Math.max(1, dist);
          const vol = (1 - dist / 36) * 0.42;
          gameAudio.playFootstep(vol, pan);
          prev.nextStepSec = this.elapsedSec + 0.38;
        }
      }

      footprints.push({
        angleRelRad: this.computeRelativeAngle(actor.x, actor.z),
        distM: Math.round(dist),
        kind: actor.inVehicleId ? 'vehicle' : 'footstep',
        x: actor.x,
        z: actor.z,
      });
    }

    footprints.sort((a, b) => {
      if (a.kind === 'gunfire' && b.kind !== 'gunfire') return -1;
      if (b.kind === 'gunfire' && a.kind !== 'gunfire') return 1;
      return a.distM - b.distM;
    });
    this.nearbyFootprints = footprints.slice(0, 8);
  }

  private applyOfflineDamageToPlayer(
    rawDmg: number,
    sourceName: string,
    srcX?: number,
    srcZ?: number,
    opts?: {
      isHeadshot?: boolean;
      bypassArmor?: boolean;
      weaponCategory?: WeaponSpec['category'];
      weaponRange?: number;
      distanceM?: number;
    }
  ): void {
    if (!this.alive || this.modeVariant === 'training' || this.matchPhase === 'warmup' || this.matchPhase === 'boarding' || this.inPlane) {
      return;
    }
    this.damageFlashSec = 0.9;
    this.triggerHaptic(50, 'damage');
    this.spawnBloodSplatter(this.px, this.py + 1.15, this.pz, 12);
    if (typeof srcX === 'number' && typeof srcZ === 'number') {
      this.damageIndicatorAngleRad = this.computeRelativeAngle(srcX, srcZ);
    }

    if (this.knocked) {
      this.bleedHp = Math.max(0, this.bleedHp - Math.round(rawDmg));
      this.cameraShake = Math.max(this.cameraShake, 0.25);
      if (this.bleedHp <= 0) {
        this.spawnGroundBloodPool(this.px, this.pz);
        gameAudio.playPlayerDeathScream();
        this.alive = false;
        this.mode = 'ended';
        this.callbacks.onMatchEnd(this.buildMatchEndResult(false, this.aliveCount, sourceName, false));
      } else {
        gameAudio.playPlayerHitGrunt();
      }
      return;
    }

    let dealtDmg = Math.max(1, Math.round(rawDmg));
    if (!opts?.bypassArmor && opts?.weaponCategory) {
      const res = resolveCombatDamage({
        weaponDamage: rawDmg,
        category: opts.weaponCategory,
        isHeadshot: Boolean(opts.isHeadshot),
        distanceM: opts.distanceM,
        weaponRange: opts.weaponRange,
        knocked: false,
        vestLevel: this.vestLevel,
        vestHp: this.armor,
        helmetLevel: this.helmetLevel,
        helmetHp: this.helmetHp,
      });
      dealtDmg = res.hpDamage;
      this.vestLevel = res.nextVestLevel;
      this.armor = res.nextVestHp;
      this.helmetLevel = res.nextHelmetLevel;
      this.helmetHp = res.nextHelmetHp;
      this.localRig.setGearLevels(this.vestLevel, this.helmetLevel, this.bagLevel, this.hasScope4x);
      this.syncGlbLoadout();
    }
    this.hp = Math.max(0, this.hp - dealtDmg);
    this.cameraShake = Math.max(this.cameraShake, 0.24);

    if (this.hp <= 0) {
      if (this.modeVariant.startsWith('tdm_')) {
        this.tdmRedScore += 1;
        gameAudio.playPlayerDeathScream();
        if (this.tdmRedScore >= 40) {
          this.alive = false;
          this.mode = 'ended';
          this.callbacks.onMatchEnd(this.buildMatchEndResult(false, 2, 'Red Squad (TDM)', true));
          return;
        }
        this.alive = false;
        this.tdmRespawnSec = 3.0;
        return;
      }

      const hasStandingMate = this.offlineBots.some(
        (m) => m.alive && !m.knocked && m.teamId === this.localTeamId
      );
      if (hasStandingMate) {
        gameAudio.playPlayerHitGrunt();
        this.knocked = true;
        this.hp = 100;
        this.bleedHp = 100;
        this.scoped = false;
        this.activeVehicleId = null;
        this.posture = 'stand';
        this.localRig.root.visible = true;
        this.localRig.setKnockState(true);
        return;
      }

      this.spawnBloodSplatter(this.px, this.py + 0.9, this.pz, 18);
      this.spawnGroundBloodPool(this.px, this.pz);
      gameAudio.playPlayerDeathScream();
      this.alive = false;
      this.mode = 'ended';
      this.callbacks.onMatchEnd(this.buildMatchEndResult(false, this.aliveCount, sourceName, false));
    } else {
      gameAudio.playPlayerHitGrunt();
    }
  }

  private emitHudNow(): void {
    const sourceActors = this.isOffline
      ? this.offlineBots
      : this.remoteActors.filter((a) => a.id !== this.localPlayerId);

    const teammateIndexMap = new Map<string, number>();
    let mateIdx = 2;
    for (const a of sourceActors) {
      if (a.teamId === this.localTeamId) {
        teammateIndexMap.set(a.id, mateIdx++);
      }
    }

    const actorsForMinimap = sourceActors.map((a) => ({
      x: a.x,
      z: a.z,
      alive: a.alive,
      isTeammate: a.teamId === this.localTeamId,
      knocked: a.knocked,
      squadNumber: teammateIndexMap.get(a.id),
    }));

    const squadmates = sourceActors
      .filter((a) => a.teamId === this.localTeamId)
      .map((a) => ({
        id: a.id,
        name: a.name,
        hp: Math.round(a.hp),
        alive: a.alive,
        knocked: a.knocked,
        bleedHp: Math.round(a.bleedHp),
        squadNumber: teammateIndexMap.get(a.id),
      }));

    const activeVeh = this.activeVehicleId ? this.vehicleMeshes.get(this.activeVehicleId)?.state ?? null : null;
    const door = this.findNearestDoor();
    const knockedMate = this.findNearestKnockedTeammate();
    const armed = this.getArmedWeapon();
    const nearFuelStation = this.fuelStations.some(
      (fs) => Math.hypot(fs.x - this.px, fs.z - this.pz) < 9.5
    );
    const lookDirX = -Math.sin(this.yaw);
    const lookDirZ = -Math.cos(this.yaw);
    const onFootFree =
      !this.inPlane &&
      !this.freefalling &&
      !this.parachuting &&
      !this.activeVehicleId &&
      !this.knocked &&
      !this.vaultState;
    const canVaultWindow =
      onFootFree &&
      findVaultableWindowAhead(this.colliders, this.px, this.py, this.pz, lookDirX, lookDirZ) !== null;
    const canClimbWall =
      onFootFree &&
      !canVaultWindow &&
      findClimbableWallAhead(this.colliders, this.px, this.py, this.pz, lookDirX, lookDirZ) !== null;

    this.callbacks.onHudUpdate({
      mapName: 'Himachal Pradesh',
      modeVariant: this.modeVariant,
      fps: this.currentFps,
      perspective: this.perspective,
      activeScope: this.activeScope,
      cantedActive: this.cantedActive,
      tdmBlueScore: this.tdmBlueScore,
      tdmRedScore: this.tdmRedScore,
      tdmRespawnSec: Math.ceil(this.tdmRespawnSec),
      lastTrainingHitDmg: this.lastTrainingHitDmg,
      markers: this.markers,
      sliding: this.slideTimerSec > 0,
      autoSprinting: this.autoSprinting,
      matchPhase: this.matchPhase,
      phaseCountdownSec: Math.ceil(this.phaseTimerSec),
      planeProgress: this.planeProgress,
      planeDistanceM: Math.round(this.planeProgress * PLANE_FLIGHT_METERS),
      planeJumpUnlockSec: this.inPlane
        ? Math.max(0, Math.ceil(PLANE_JUMP_LOCK_SEC - this.planeProgress * PLANE_SEC))
        : 0,
      playersInPlane: this.playersInPlane,
      inPlane: this.inPlane,
      freefalling: this.freefalling,
      canOpenParachute: this.freefalling && !this.parachuting,
      skydivingSpeedKmh: this.skydivingSpeedKmh,
      skydivingPitchMode: this.skydivingPitchMode,
      posture: this.posture,
      planeX: this.planeX,
      planeZ: this.planeZ,
      planeYaw: this.planeYaw,
      planeStartX: this.planeStartX,
      planeStartZ: this.planeStartZ,
      planeEndX: this.planeEndX,
      planeEndZ: this.planeEndZ,
      hp: Math.round(this.hp),
      armor: Math.round(this.armor),
      aliveCount: this.aliveCount,
      totalCount: this.totalCount,
      kills: this.kills,
      damageDealt: this.localDamageDealt,
      weapon: this.weapon,
      weaponSlots: { ...this.weaponSlots },
      activeSlot: this.activeSlot,
      armedWeapon: armed,
      ammoInMag: armed ? this.mags[armed] : 0,
      reserveAmmo: this.reserveAmmo,
      medkits: this.medkits,
      firstAids: this.firstAids,
      bandages: this.bandages,
      coolDrinks: this.coolDrinks,
      painkillers: this.painkillers,
      boost: Math.round(this.boost),
      vestLevel: this.vestLevel,
      helmetLevel: this.helmetLevel,
      helmetHp: Math.round(this.helmetHp),
      bagLevel: this.bagLevel,
      hasScope4x: this.hasScope4x,
      hasComp: this.hasComp,
      hasExtMag: this.hasExtMag,
      fragCount: this.fragCount,
      smokeCount: this.smokeCount,
      molotovCount: this.molotovCount,
      activeEmote: this.activeEmote,
      reloading: this.reloadTimerMs > 0,
      fireMode: armed && armed !== 'knife' ? this.getActiveFireMode(armed) : 'auto',
      canSwitchFireMode: Boolean(armed && armed !== 'knife' && this.getWeaponFireModes(armed).length > 1),
      scoped: this.scoped,
      peekLean: this.peekLean,
      knocked: this.knocked,
      bleedHp: Math.round(this.bleedHp),
      reviveProgress: this.reviveProgress,
      nearbyKnockedTeammate: knockedMate ? { id: knockedMate.id, name: knockedMate.name } : null,
      parachuting: this.parachuting,
      parachuteAltM: Math.max(
        0,
        Math.min(
          SKY_DISPLAY_MAX_ALT_M,
          Math.round(((this.py - this.walkSurfaceHeightAt(this.px, this.pz)) / SKY_WORLD_CEILING_AGL) * SKY_DISPLAY_MAX_ALT_M)
        )
      ),
      inVehicle: activeVeh,
      nearbyVehicle: activeVeh ? null : this.findNearestVehicle(),
      nearbyDoor: door ? { id: door.id, open: door.open } : null,
      canVaultWindow,
      canClimbWall,
      vehicleSpeedKmh: Math.round(Math.abs(this.vehicleSpeed) * 3.6),
      vehicleGear:
        !activeVeh || Math.abs(this.vehicleSpeed) < 0.35
          ? 'N'
          : this.vehicleSpeed < -0.35
          ? 'R'
          : Math.abs(this.vehicleSpeed) * 3.6 < 22
          ? '1'
          : Math.abs(this.vehicleSpeed) * 3.6 < 45
          ? '2'
          : Math.abs(this.vehicleSpeed) * 3.6 < 68
          ? '3'
          : Math.abs(this.vehicleSpeed) * 3.6 < 92
          ? '4'
          : '5',
      vehicleSeatIndex: this.activeSeatIndex,
      nearFuelStation,
      isSwimming: this.isSwimming,
      jerryCans: this.jerryCans,
      repairKits: this.repairKits,
      attachments: { ...this.attachments },
      availableAttachments: Array.from(this.availableAttachments),
      district: getDistrictAt(this.px, this.pz),
      matchMode: this.matchMode,
      playerLevel: this.localLevel,
      matchTierName: this.matchTierName,
      zoneStage: this.zoneStage,
      remainingSec: Math.max(0, MATCH_DURATION_SEC - Math.floor(this.matchElapsedSec)),
      outsideZoneWarning:
        this.modeVariant === 'classic' &&
        this.matchPhase === 'plane' &&
        !this.inPlane &&
        !this.freefalling &&
        !this.parachuting &&
        Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ) > this.zoneRadius,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      zoneX: this.zoneX,
      zoneZ: this.zoneZ,
      zoneRadius: this.zoneRadius,
      nextZoneX: this.nextZoneX,
      nextZoneZ: this.nextZoneZ,
      nextZoneRadius: this.nextZoneRadius,
      airdrops: Array.from(this.airDropRigs.values()).map((e) => e.state),
      redZone: { ...this.redZone },
      nearbyAirDrop: this.findNearestAirDrop(),
      nearbyFootprints: this.nearbyFootprints,
      lastKillEvent: this.lastKillEvent,
      damageFlashSec: this.damageFlashSec,
      damageIndicatorAngleRad: this.damageIndicatorAngleRad,
      hitmarker: this.hitmarkerState,
      nearbyLoot: this.findNearestLoot(),
      pointerLocked: this.pointerLocked,
      squadmates,
      actorsForMinimap,
      isJumpLeader: !this.jumpLeaderId || this.jumpLeaderId === this.localPlayerId,
      followingJumpLeader: this.followingJumpLeader,
      jumpLeaderName:
        this.jumpLeaderId && this.jumpLeaderId !== this.localPlayerId
          ? this.remoteActors.find((a) => a.id === this.jumpLeaderId)?.name ?? 'Leader'
          : this.localName,
      syncWaitingForParty: this.syncWaitingForParty,
      eliminated: this.localEliminated,
      spectating: this.spectating,
      ...(() => {
        const aliveMates = this.getAliveSpectateTargets();
        const specTarget = this.spectating
          ? aliveMates.find((m) => m.id === this.spectateTargetId) ?? aliveMates[0] ?? null
          : null;
        return {
          spectateTargetId: specTarget?.id ?? null,
          spectateTargetName: specTarget?.name ?? null,
          spectateTargetHp: specTarget ? Math.round(specTarget.hp) : 0,
          spectateTargetArmor: specTarget ? Math.round(specTarget.armor) : 0,
          spectateTargetKills: specTarget?.kills ?? 0,
          aliveTeammatesCount: aliveMates.length,
        };
      })(),
      deadRecallableTeammatesCount: this.deadRecallableTeammatesCount,
      canBeRecalled: this.canBeRecalled && this.recallWindowOpen,
      recalledNotice: this.recalledNotice,
      recallWindowOpen: this.recallWindowOpen,
      recallTowers: this.recallTowers,
      nearbyRecallTower: this.findNearestReadyRecallTower(),
      weather: { ...this.liveWeather, isNight: false },
    });
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      if (this.disposed || this.contextLost) return;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (!gl || gl.isContextLost()) {
        this.contextLost = true;
        return;
      }
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        this.frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      let polls = 0;
      const poll = () => {
        if (this.disposed || this.contextLost || gl.isContextLost()) {
          gl.deleteSync(sync);
          this.contextLost = this.contextLost || gl.isContextLost();
          return;
        }
        polls += 1;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && polls < 45) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 65);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (this.disposed || this.contextLost) return;
      const now = performance.now();
      const tierFps = this.settings.graphics?.fpsTier ?? this.settings.fpsCap ?? 60;
      const effectiveFps = this.settings.graphics?.batterySaver ? Math.min(30, tierFps) : tierFps;
      const minInterval = effectiveFps < 110 ? Math.max(0, Math.floor(1000 / effectiveFps) - 2) : 0;
      if (this.pausedForOverlay) {
        this.lastTimeMs = now;
        this.frameId = window.setTimeout(tick, 140);
        return;
      }
      if (minInterval > 0 && now - this.lastRenderMs < minInterval) {
        this.frameId = this.isSoftwareGl ? window.setTimeout(tick, 16) : requestAnimationFrame(tick);
        return;
      }
      this.lastRenderMs = now;
      const dt = Math.min((now - this.lastTimeMs) / 1000, 0.05);
      this.lastTimeMs = now;

      this.fpsFrames += 1;
      this.fpsAccumSec += dt;
      if (this.fpsAccumSec >= 0.6) {
        this.currentFps = Math.max(1, Math.round(this.fpsFrames / this.fpsAccumSec));
        const sampleSec = this.fpsAccumSec;
        this.fpsFrames = 0;
        this.fpsAccumSec = 0;
        // Lightweight adaptive resolution scaler during active play on hardware WebGL
        if (!this.isSoftwareGl && this.mode === 'playing') {
          if (this.currentFps < 26) {
            this.lowFpsAccumSec += sampleSec;
            this.highFpsAccumSec = 0;
            if (this.lowFpsAccumSec >= 3.0) {
              this.lowFpsAccumSec = 0;
              if (this.adaptiveRenderScale > 0.78) {
                this.adaptiveRenderScale = Math.max(0.78, Number((this.adaptiveRenderScale - 0.11).toFixed(2)));
                this.applyQualitySettings();
              } else if (!this.adaptiveDisableBloom && this.currentFps < 24) {
                this.adaptiveDisableBloom = true;
                this.applyQualitySettings();
              }
            }
          } else if (this.currentFps > 48 && (this.adaptiveRenderScale < 1 || this.adaptiveDisableBloom)) {
            this.highFpsAccumSec += sampleSec;
            this.lowFpsAccumSec = 0;
            if (this.highFpsAccumSec >= 6.0) {
              this.highFpsAccumSec = 0;
              if (this.adaptiveDisableBloom) {
                this.adaptiveDisableBloom = false;
              } else {
                this.adaptiveRenderScale = Math.min(1, Number((this.adaptiveRenderScale + 0.08).toFixed(2)));
              }
              this.applyQualitySettings();
            }
          } else {
            this.lowFpsAccumSec = Math.max(0, this.lowFpsAccumSec - sampleSec * 0.5);
          }
        }
      }

      try {
        this.stepSimulation(dt);
        if (!this.contextLost && !this.renderer.getContext().isContextLost()) {
          if (this.renderer.shadowMap.enabled && !this.renderer.shadowMap.autoUpdate) {
            this.shadowFrameCounter = (this.shadowFrameCounter + 1) & 1;
            if (this.shadowFrameCounter === 0) {
              this.renderer.shadowMap.needsUpdate = true;
            }
          }
          if (this.composerEnabled && this.composer) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.camera);
          }
        } else {
          this.contextLost = true;
        }
      } catch (err) {
        console.error('Simulation frame recovered:', err);
      }

      if (this.contextLost) return;
      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.loopTickFn = tick;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    this.heldKeys.add(e.code);
    if (this.mode !== 'playing') return;
    if ((e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'ArrowUp' || e.code === 'ArrowDown') && this.autoSprinting) {
      this.autoSprinting = false;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.triggerJump();
    } else if (e.code === 'KeyC' && !e.repeat) {
      this.toggleCrouch();
    } else if (e.code === 'KeyZ' && !e.repeat) {
      this.toggleProne();
    } else if (e.code === 'KeyR') {
      const knockedMate = this.findNearestKnockedTeammate();
      if (knockedMate) this.revivingHeld = true;
      else if (!e.repeat) this.triggerReload();
    } else if (e.code === 'KeyF' && !e.repeat) {
      this.triggerInteract();
    } else if (e.code === 'KeyH' && !e.repeat) {
      this.triggerMedkit();
    } else if (e.code === 'KeyG' && !e.repeat) {
      this.throwGrenade('frag');
    } else if (e.code === 'KeyB' && !e.repeat) {
      this.throwGrenade('smoke');
    } else if (e.code === 'KeyT' && !e.repeat) {
      this.throwGrenade('molotov');
    } else if (e.code === 'KeyJ' && !e.repeat) {
      this.playEmote('victory_dance');
    } else if (e.code === 'KeyV' && !e.repeat) {
      this.toggleScope();
    } else if (e.code === 'KeyN' && !e.repeat) {
      this.cycleFireMode();
    } else if (e.code === 'KeyQ' && !e.repeat) {
      this.setPeekInput(-1, true);
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.setPeekInput(1, true);
    } else if (e.code === 'KeyM' && !e.repeat) {
      this.callbacks.onMapToggle?.();
    } else if (e.code === 'KeyX' && !e.repeat) {
      this.selectWeaponSlot(0);
    } else if (e.code.startsWith('Digit') && !e.repeat) {
      const num = Number(e.code.replace('Digit', ''));
      if (num >= 1 && num <= 3) this.selectWeaponSlot(num as ActiveWeaponSlot);
    } else if (e.code === 'Escape' && !e.repeat) {
      this.callbacks.onPauseRequest();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
    if (e.code === 'KeyR') {
      this.revivingHeld = false;
    } else if (e.code === 'KeyQ' && this.settings.peekMode === 'hold') {
      this.setPeekInput(-1, false);
    } else if (e.code === 'KeyE' && this.settings.peekMode === 'hold') {
      this.setPeekInput(1, false);
    }
  };

  private onWindowBlur = () => {
    this.resetMovementInputs(true);
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.resetMovementInputs(true);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing' || e.pointerType === 'touch') return;
    if (e.button === 2) {
      if (this.settings.basic.scopeMode === 'hold') {
        this.toggleScope(true);
      } else {
        this.toggleScope();
      }
      return;
    }
    if (e.button === 0) {
      const spec = WEAPON_SPECS[this.weapon];
      const releaseMode =
        (isSniperCategory(spec.category) && this.settings.basic.boltActionMode === 'release') ||
        (isShotgunCategory(spec.category) && this.settings.basic.shotgunMode === 'release');
      if (releaseMode) {
        this.pendingReleaseFire = true;
      } else {
        this.mouseDownLeft = true;
      }
      this.dragLookActive = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.button === 2 && this.settings.basic.scopeMode === 'hold') {
      this.toggleScope(false);
    }
    if (e.button === 0) {
      if (this.pendingReleaseFire) {
        this.pendingReleaseFire = false;
        this.fireWeapon();
      }
      this.mouseDownLeft = false;
      this.triggerReleasedSinceShot = true;
      this.dragLookActive = false;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    if (document.pointerLockElement === this.renderer.domElement) {
      const isFiring = this.mouseDownLeft || this.mobileFiring;
      if (this.scoped && !this.settings.basic.cameraRotWhileAds && !isFiring) return;
      const map = isFiring ? this.settings.sensitivity.ads : this.settings.sensitivity.camera;
      const scopeMult = this.getScopeSensMultiplier(map);
      const sens = this.scoped
        ? 0.0014 * this.settings.scopeSensitivity * scopeMult
        : 0.0024 * this.settings.lookSensitivity * scopeMult;
      this.yaw -= e.movementX * sens;
      const minPitch = this.freefalling ? -1.18 : -0.78;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, minPitch, 0.58);
    } else if (this.dragLookActive) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.addMobileAim(dx, dy);
    }
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent) => {
    if (this.mode !== 'playing') return;
    const gMode = this.settings.sensitivity.gyroMode;
    if (gMode === 'off') return;
    if (gMode === 'scope' && !this.scoped) {
      this.lastGyroBeta = null;
      this.lastGyroGamma = null;
      return;
    }
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
    if (this.lastGyroBeta === null || this.lastGyroGamma === null) {
      this.lastGyroBeta = e.beta;
      this.lastGyroGamma = e.gamma;
      return;
    }
    const dBeta = e.beta - this.lastGyroBeta;
    const dGamma = e.gamma - this.lastGyroGamma;
    this.lastGyroBeta = e.beta;
    this.lastGyroGamma = e.gamma;
    if (Math.abs(dBeta) > 25 || Math.abs(dGamma) > 25) return;
    const isFiring = this.mouseDownLeft || this.mobileFiring;
    const gMap = isFiring ? this.settings.sensitivity.adsGyro : this.settings.sensitivity.gyro;
    const scale = this.getScopeSensMultiplier(gMap) * 0.012 * (this.settings.sensitivity.gyroReverse ? -1 : 1);
    this.yaw -= dGamma * scale;
    const minPitch = this.freefalling ? -1.18 : -0.78;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dBeta * scale, minPitch, 0.58);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.heldKeys.clear();
      this.mouseDownLeft = false;
      this.dragLookActive = false;
      this.revivingHeld = false;
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private syncOpaqueLobbyWorldVisibility(opaqueLobby: boolean): void {
    if (!opaqueLobby) {
      for (const [obj, prev] of this.hiddenForOpaqueLobby) {
        if (obj.parent === this.scene) {
          obj.visible = prev;
        }
      }
      this.hiddenForOpaqueLobby.clear();
      this.wasOpaqueLobby = false;
      this.lastOpaqueSceneChildCount = -1;
      return;
    }

    const children = this.scene.children;
    for (let i = 0; i < children.length; i++) {
      const obj = children[i];
      if (
        (obj as THREE.Light).isLight ||
        obj === this.sunLight.target ||
        obj === this.lobbyShowcaseGroup ||
        obj === this.localRig?.root ||
        obj === this.lobbyPetRig?.root ||
        obj === this.lobbyGarageRig?.root
      ) {
        if (this.hiddenForOpaqueLobby.has(obj)) {
          obj.visible = this.hiddenForOpaqueLobby.get(obj) ?? true;
          this.hiddenForOpaqueLobby.delete(obj);
        }
        continue;
      }
      let isPartyRig = false;
      for (let p = 0; p < this.lobbyPartySlots.length; p++) {
        if (this.lobbyPartySlots[p].rig.root === obj) {
          isPartyRig = true;
          break;
        }
      }
      if (isPartyRig) continue;
      if (obj.visible) {
        this.hiddenForOpaqueLobby.set(obj, true);
        obj.visible = false;
      }
    }
    if (this.lobbyAuraRing && this.lobbyEnv?.isUsingBackdropPlate()) {
      this.lobbyAuraRing.visible = false;
    }
    this.wasOpaqueLobby = true;
    this.lastOpaqueSceneChildCount = children.length;
  }

  private onResize = () => {
    if (!this.container || this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 2 || h < 2) return;
    const dpr = this.renderer.getPixelRatio();
    const targetBufW = Math.max(1, Math.round(w * dpr));
    const targetBufH = Math.max(1, Math.round(h * dpr));
    const dom = this.renderer.domElement;
    const sizeChanged = dom.width !== targetBufW || dom.height !== targetBufH;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (sizeChanged) {
      this.renderer.setSize(w, h);
      this.composer?.setPixelRatio(dpr);
      this.composer?.setSize(w, h);
      this.lastViewOffsetKey = '';
      if (this.mode === 'title' && this.lobbyStage === 'lobby' && Math.abs(this.lobbyDrawerOffset) > 0.001) {
        this.camera.setViewOffset(targetBufW, targetBufH, targetBufW * this.lobbyDrawerOffset, 0, targetBufW, targetBufH);
        this.camera.updateProjectionMatrix();
      }
    }
    this.bloomPass?.resolution.set(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.gradePass?.uniforms.uResolution.value.set(w * dpr, h * dpr);
    this.fxaaPass?.uniforms['resolution'].value.set(
      1 / Math.max(1, w * dpr),
      1 / Math.max(1, h * dpr)
    );
    if (
      sizeChanged &&
      !this.contextLost &&
      !this.pausedForOverlay &&
      this.renderer.getContext() &&
      !this.renderer.getContext().isContextLost()
    ) {
      if (this.composerEnabled && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
    if (!this.disposed && this.loopTickFn) {
      this.frameId = this.isSoftwareGl
        ? window.setTimeout(this.loopTickFn, 32)
        : requestAnimationFrame(this.loopTickFn);
    }
  };

  private onOrientationChange = () => {
    this.onResize();
    if (this.resizeTimerId !== null) {
      window.clearTimeout(this.resizeTimerId);
    }
    this.resizeTimerId = window.setTimeout(() => {
      this.resizeTimerId = null;
      this.onResize();
    }, 150);
  };

  private bindInputs(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    gsap.killTweensOf(this.lobbyCamState);
    gsap.killTweensOf(this.weaponSpringState);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    const dom = this.renderer?.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.resizeTimerId !== null) {
      window.clearTimeout(this.resizeTimerId);
      this.resizeTimerId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    if (dom) {
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('contextmenu', this.onContextMenu);
      dom.removeEventListener('webglcontextlost', this.onContextLost);
      dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    }
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);

    this.decorations?.dispose();
    this.textures?.dispose();
    this.envRenderTarget?.dispose();
    this.skyDomeMesh?.geometry.dispose();
    (this.skyDomeMesh?.material as THREE.Material | undefined)?.dispose();
    this.distantMountainMesh?.geometry.dispose();
    (this.distantMountainMesh?.material as THREE.Material | undefined)?.dispose();
    this.snowPoints?.geometry.dispose();
    (this.snowPoints?.material as THREE.Material | undefined)?.dispose();
    this.rainLines?.geometry.dispose();
    (this.rainLines?.material as THREE.Material | undefined)?.dispose();
    this.skyWindLines?.geometry.dispose();
    (this.skyWindLines?.material as THREE.Material | undefined)?.dispose();
    this.terrainMesh?.geometry.dispose();
    (this.terrainMesh?.material as THREE.Material | undefined)?.dispose();
    this.waterMesh?.geometry.dispose();
    (this.waterMesh?.material as THREE.Material | undefined)?.dispose();
    this.zoneMesh?.geometry.dispose();
    (this.zoneMesh?.material as THREE.Material | undefined)?.dispose();
    this.nextZoneMesh?.geometry.dispose();
    (this.nextZoneMesh?.material as THREE.Material | undefined)?.dispose();
    this.redZoneMesh?.geometry.dispose();
    (this.redZoneMesh?.material as THREE.Material | undefined)?.dispose();
    this.clearTrainingDummies();
    this.clearAirDrops();
    this.activeEffects.forEach((e) => this.disposeGroupResources(e.group));
    this.activeEffects = [];
    this.activeFirePools.forEach((fp) => {
      this.scene?.remove(fp.ring, fp.coreLight);
      fp.ring.geometry.dispose();
      (fp.ring.material as THREE.Material).dispose();
    });
    this.activeFirePools = [];
    this.killWaves.forEach((w) => this.disposeGroupResources(w.group));
    this.killWaves = [];
    this.dustPuffs.forEach((p) => {
      this.scene?.remove(p.sprite);
      (p.sprite.material as THREE.Material).dispose();
    });
    this.dustPuffs = [];
    this.previewRenderTarget?.dispose();
    this.previewRenderTarget = null;
    this.mapPreviewCache.clear();
    this.lobbyEnv?.dispose();
    this.lobbyEnv = null;
    this.lobbyXSuitVfx?.dispose();
    this.lobbyXSuitVfx = null;
    this.lobbyInspectModel?.dispose();
    this.lobbyInspectModel = null;
    if (this.lobbyParkedVehicleRig) {
      this.lobbyShowcaseGroup?.remove(this.lobbyParkedVehicleRig.root);
      disposeObject3D(this.lobbyParkedVehicleRig.root);
      this.lobbyParkedVehicleRig = null;
    }
    if (this.lobbyGarageRig) {
      this.scene?.remove(this.lobbyGarageRig.root);
      disposeObject3D(this.lobbyGarageRig.root);
      this.lobbyGarageRig = null;
    }
    if (this.lobbyPetRig) {
      this.scene?.remove(this.lobbyPetRig.root);
      this.lobbyPetRig.dispose?.();
    }
    if (this.inGamePetRig) {
      this.scene?.remove(this.inGamePetRig.root);
      this.inGamePetRig.dispose?.();
    }
    this.unsubGlbReady?.();
    this.unsubGlbReady = null;
    for (const slot of this.lobbyPartySlots) {
      this.scene?.remove(slot.rig.root);
      slot.glbBot?.dispose();
    }
    this.lobbyPartySlots = [];
    for (const slot of this.rigPool) {
      slot.glbBot?.dispose();
    }
    for (const g of this.dyingGhosts) {
      g.glbBot?.dispose();
    }
    this.dyingGhosts = [];
    for (const sc of this.shellCasings) {
      this.scene?.remove(sc.mesh);
    }
    this.shellCasings[0]?.mesh.geometry.dispose();
    (this.shellCasings[0]?.mesh.material as THREE.Material | undefined)?.dispose();
    this.shellCasings = [];
    this.glbController?.dispose();
    this.glbController = null;
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
