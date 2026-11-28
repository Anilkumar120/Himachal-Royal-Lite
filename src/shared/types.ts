export type HimachalDistrict =
  | 'Shimla'
  | 'Manali'
  | 'Kangra'
  | 'Dharamshala'
  | 'Chamba'
  | 'Hamirpur'
  | 'Una'
  | 'Sujanpur'
  | 'Mandi'
  | 'Bilaspur'
  | 'Solan'
  | 'Kinnaur'
  | 'LahaulSpiti';

export type AuthProvider = 'guest' | 'google' | 'facebook';

export type QualityTier = 'lite' | 'balanced' | 'hd';

export type MatchPhase = 'warmup' | 'boarding' | 'plane' | 'ended';

export type PlayerPosture = 'stand' | 'crouch' | 'prone';

export type FingerPreset = '2finger' | '3finger' | '4finger' | '5finger' | '6finger';

export type GameModeVariant =
  | 'classic'
  | 'tdm_warehouse'
  | 'tdm_hangar'
  | 'tdm_ruins'
  | 'training';

export interface GameModeVariantSpec {
  id: GameModeVariant;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
}

export const GAME_MODE_VARIANTS: GameModeVariantSpec[] = [
  {
    id: 'classic',
    label: 'Classic Himachal 100P',
    shortLabel: 'Classic BR',
    badge: '100P · 10m',
    description: 'Full 13-district Himachal Pradesh Battle Royale with C-130 plane, 4 blue zones & airdrops.',
  },
  {
    id: 'tdm_warehouse',
    label: 'TDM: Kangra Warehouse (4v4)',
    shortLabel: 'TDM Warehouse',
    badge: '4v4 · 40 Kills',
    description: 'Fast-paced 4v4 Team Deathmatch inside Kangra Fort warehouse with 3s respawns.',
  },
  {
    id: 'tdm_hangar',
    label: 'TDM: Shimla Ridge Hangar (4v4)',
    shortLabel: 'TDM Hangar',
    badge: '4v4 · 40 Kills',
    description: 'Close-quarters snow hangar gunfights with slide & crouch peeks.',
  },
  {
    id: 'tdm_ruins',
    label: 'TDM: Sujanpur Heritage Ruins (4v4)',
    shortLabel: 'TDM Ruins',
    badge: '4v4 · 40 Kills',
    description: 'Mid-range tactical cover lanes across Sujanpur stone ruins.',
  },
  {
    id: 'training',
    label: 'Solang Training Ground',
    shortLabel: 'Training',
    badge: 'Range · Free',
    description: 'Test every gun, scope (Red Dot–8x), sensitivity & gyro on static/moving targets.',
  },
];

export type ScopeMagnification = 'iron' | 'red_dot' | '2x' | '3x' | '4x' | '6x' | '8x';

export interface ScopeMagnificationSpec {
  id: ScopeMagnification;
  label: string;
  fov: number;
}

export const SCOPE_MAGNIFICATIONS: ScopeMagnificationSpec[] = [
  { id: 'iron', label: 'Iron', fov: 46 },
  { id: 'red_dot', label: 'Red Dot', fov: 40 },
  { id: '2x', label: '2x', fov: 30 },
  { id: '3x', label: '3x', fov: 22 },
  { id: '4x', label: '4x', fov: 17 },
  { id: '6x', label: '6x', fov: 12 },
  { id: '8x', label: '8x', fov: 9 },
];

export interface TacticalMarker {
  id: string;
  kind: 'enemy' | 'loot' | 'defend' | 'move';
  label: string;
  x: number;
  z: number;
  createdAt: number;
}

export type MobileControlId =
  | 'joystick'
  | 'fire_left'
  | 'fire_right'
  | 'scope'
  | 'peek_left'
  | 'peek_right'
  | 'crouch'
  | 'prone'
  | 'jump'
  | 'reload'
  | 'medkit'
  | 'frag'
  | 'smoke'
  | 'sprint_lock'
  | 'fpp_tpp'
  | 'canted'
  | 'quick_scope'
  | 'slide'
  | 'mark'
  | 'backpack'
  | 'door'
  | 'drive'
  | 'horn'
  | 'boost'
  | 'revive'
  | 'cancel_throw';

export interface ControlLayoutItem {
  id: MobileControlId;
  label: string;
  xPct: number; // 0..100 from left
  yPct: number; // 0..100 from top
  scale: number; // 0.6..1.6
  opacity?: number; // 0.15..1.0
  visible?: boolean;
}

function buildFullLayout(
  overrides: Partial<Record<MobileControlId, Partial<ControlLayoutItem>>>
): Record<MobileControlId, ControlLayoutItem> {
  const base: Record<MobileControlId, ControlLayoutItem> = {
    joystick: { id: 'joystick', label: 'Move', xPct: 13, yPct: 79, scale: 1.0, opacity: 0.9, visible: true },
    fire_left: { id: 'fire_left', label: 'Fire (L)', xPct: 27, yPct: 18, scale: 1.12, opacity: 0.92, visible: true },
    fire_right: { id: 'fire_right', label: 'Fire (R)', xPct: 82, yPct: 66, scale: 1.02, opacity: 0.92, visible: true },
    scope: { id: 'scope', label: 'Scope', xPct: 93, yPct: 46, scale: 1.0, opacity: 0.92, visible: true },
    peek_left: { id: 'peek_left', label: 'Peek-L', xPct: 74, yPct: 44, scale: 0.88, opacity: 0.88, visible: true },
    peek_right: { id: 'peek_right', label: 'Peek-R', xPct: 83, yPct: 44, scale: 0.88, opacity: 0.88, visible: true },
    crouch: { id: 'crouch', label: 'Crouch', xPct: 84, yPct: 84, scale: 0.92, opacity: 0.88, visible: true },
    prone: { id: 'prone', label: 'Prone', xPct: 93, yPct: 84, scale: 0.92, opacity: 0.88, visible: true },
    jump: { id: 'jump', label: 'Jump', xPct: 93, yPct: 63, scale: 0.94, opacity: 0.9, visible: true },
    reload: { id: 'reload', label: 'Reload', xPct: 74, yPct: 88, scale: 0.9, opacity: 0.9, visible: true },
    medkit: { id: 'medkit', label: 'Med', xPct: 24, yPct: 72, scale: 0.82, opacity: 0.88, visible: true },
    frag: { id: 'frag', label: 'Frag', xPct: 5, yPct: 62, scale: 0.8, opacity: 0.88, visible: true },
    smoke: { id: 'smoke', label: 'Smoke', xPct: 5, yPct: 74, scale: 0.8, opacity: 0.88, visible: true },
    sprint_lock: { id: 'sprint_lock', label: 'Sprint', xPct: 16, yPct: 59, scale: 0.78, opacity: 0.85, visible: true },
    fpp_tpp: { id: 'fpp_tpp', label: 'FPP', xPct: 65, yPct: 71, scale: 0.84, opacity: 0.88, visible: true },
    canted: { id: 'canted', label: 'Canted', xPct: 94, yPct: 21, scale: 0.84, opacity: 0.88, visible: true },
    quick_scope: { id: 'quick_scope', label: 'Scope+', xPct: 85, yPct: 21, scale: 0.84, opacity: 0.88, visible: true },
    slide: { id: 'slide', label: 'Slide', xPct: 65, yPct: 85, scale: 0.84, opacity: 0.85, visible: true },
    mark: { id: 'mark', label: 'Mark', xPct: 75, yPct: 21, scale: 0.84, opacity: 0.88, visible: true },
    backpack: { id: 'backpack', label: 'Bag', xPct: 24, yPct: 84, scale: 0.84, opacity: 0.9, visible: true },
    door: { id: 'door', label: 'Door', xPct: 57, yPct: 63, scale: 0.84, opacity: 0.9, visible: true },
    drive: { id: 'drive', label: 'Drive', xPct: 57, yPct: 50, scale: 0.85, opacity: 0.92, visible: true },
    horn: { id: 'horn', label: 'Horn', xPct: 72, yPct: 60, scale: 0.82, opacity: 0.9, visible: true },
    boost: { id: 'boost', label: 'Nitro', xPct: 92, yPct: 73, scale: 0.85, opacity: 0.92, visible: true },
    revive: { id: 'revive', label: 'Revive', xPct: 50, yPct: 66, scale: 0.95, opacity: 0.95, visible: true },
    cancel_throw: { id: 'cancel_throw', label: 'Cancel', xPct: 50, yPct: 30, scale: 0.82, opacity: 0.85, visible: false },
  };
  for (const key of Object.keys(overrides) as MobileControlId[]) {
    base[key] = { ...base[key], ...overrides[key] };
  }
  return base;
}

export const MOBILE_PRESET_LAYOUTS: Record<FingerPreset, Record<MobileControlId, ControlLayoutItem>> = {
  '2finger': buildFullLayout({
    fire_left: { xPct: 25, yPct: 53, scale: 0.98 },
    fire_right: { xPct: 82, yPct: 66, scale: 1.12 },
    scope: { xPct: 93, yPct: 46, scale: 1.0 },
    peek_left: { xPct: 74, yPct: 44, scale: 0.88 },
    peek_right: { xPct: 83, yPct: 44, scale: 0.88 },
    crouch: { xPct: 84, yPct: 84, scale: 0.92 },
    prone: { xPct: 93, yPct: 84, scale: 0.92 },
    jump: { xPct: 93, yPct: 63, scale: 0.94 },
  }),
  '3finger': buildFullLayout({
    fire_left: { xPct: 27, yPct: 18, scale: 1.14 },
    fire_right: { xPct: 82, yPct: 66, scale: 1.02 },
    scope: { xPct: 93, yPct: 46, scale: 1.0 },
    peek_left: { xPct: 74, yPct: 44, scale: 0.88 },
    peek_right: { xPct: 83, yPct: 44, scale: 0.88 },
  }),
  '4finger': buildFullLayout({
    joystick: { xPct: 13, yPct: 79, scale: 1.0 },
    fire_left: { xPct: 27, yPct: 18, scale: 1.15 },
    fire_right: { xPct: 74, yPct: 71, scale: 0.9 },
    scope: { xPct: 74, yPct: 33, scale: 1.1 },
    peek_left: { xPct: 71, yPct: 49, scale: 0.9 },
    peek_right: { xPct: 81, yPct: 49, scale: 0.9 },
    crouch: { xPct: 84, yPct: 85, scale: 0.95 },
    prone: { xPct: 93, yPct: 85, scale: 0.92 },
    jump: { xPct: 93, yPct: 61, scale: 0.98 },
    reload: { xPct: 83, yPct: 68, scale: 0.92 },
    fpp_tpp: { xPct: 64, yPct: 72, scale: 0.84 },
    slide: { xPct: 64, yPct: 86, scale: 0.84 },
  }),
  '5finger': buildFullLayout({
    joystick: { xPct: 13, yPct: 79, scale: 1.0 },
    fire_left: { xPct: 27, yPct: 17, scale: 1.16 },
    fire_right: { xPct: 67, yPct: 28, scale: 0.92 },
    scope: { xPct: 78, yPct: 24, scale: 1.12 },
    peek_left: { xPct: 71, yPct: 46, scale: 0.92 },
    peek_right: { xPct: 81, yPct: 46, scale: 0.92 },
    crouch: { xPct: 84, yPct: 84, scale: 0.95 },
    prone: { xPct: 93, yPct: 84, scale: 0.92 },
    jump: { xPct: 93, yPct: 61, scale: 0.98 },
    reload: { xPct: 83, yPct: 66, scale: 0.92 },
    mark: { xPct: 67, yPct: 41, scale: 0.78 },
  }),
  '6finger': buildFullLayout({
    joystick: { xPct: 13, yPct: 79, scale: 1.0 },
    fire_left: { xPct: 27, yPct: 17, scale: 1.16 },
    fire_right: { xPct: 34, yPct: 28, scale: 0.9 },
    scope: { xPct: 77, yPct: 24, scale: 1.14 },
    peek_left: { xPct: 71, yPct: 46, scale: 0.92 },
    peek_right: { xPct: 81, yPct: 46, scale: 0.92 },
    crouch: { xPct: 84, yPct: 84, scale: 0.95 },
    prone: { xPct: 93, yPct: 84, scale: 0.92 },
    jump: { xPct: 93, yPct: 61, scale: 0.98 },
    reload: { xPct: 83, yPct: 66, scale: 0.92 },
    slide: { xPct: 66, yPct: 82, scale: 0.85 },
  }),
};

export interface ScopeSensitivityMap {
  tppNoScope: number;
  fppNoScope: number;
  tppAim: number;
  fppAim: number;
  redDot: number;
  x2: number;
  x3: number;
  x4: number;
  x6: number;
  x8: number;
}

export interface FreeLookSensitivityMap {
  tppCharVehicle: number;
  parachute: number;
  fppChar: number;
}

export type SensitivityPresetTier = 'low' | 'medium' | 'high' | 'pro' | 'custom';

export const SENSITIVITY_PRESETS: Record<
  Exclude<SensitivityPresetTier, 'custom'>,
  {
    camera: ScopeSensitivityMap;
    ads: ScopeSensitivityMap;
    gyro: ScopeSensitivityMap;
    adsGyro: ScopeSensitivityMap;
    freeLook: FreeLookSensitivityMap;
  }
> = {
  low: {
    camera: { tppNoScope: 70, fppNoScope: 65, tppAim: 45, fppAim: 45, redDot: 35, x2: 26, x3: 18, x4: 14, x6: 10, x8: 8 },
    ads: { tppNoScope: 70, fppNoScope: 65, tppAim: 45, fppAim: 45, redDot: 36, x2: 26, x3: 18, x4: 14, x6: 10, x8: 8 },
    gyro: { tppNoScope: 120, fppNoScope: 115, tppAim: 95, fppAim: 95, redDot: 90, x2: 80, x3: 65, x4: 55, x6: 40, x8: 32 },
    adsGyro: { tppNoScope: 125, fppNoScope: 120, tppAim: 100, fppAim: 100, redDot: 95, x2: 85, x3: 70, x4: 58, x6: 42, x8: 35 },
    freeLook: { tppCharVehicle: 85, parachute: 85, fppChar: 75 },
  },
  medium: {
    camera: { tppNoScope: 100, fppNoScope: 95, tppAim: 65, fppAim: 65, redDot: 52, x2: 38, x3: 27, x4: 20, x6: 15, x8: 11 },
    ads: { tppNoScope: 100, fppNoScope: 95, tppAim: 65, fppAim: 65, redDot: 55, x2: 40, x3: 28, x4: 22, x6: 16, x8: 12 },
    gyro: { tppNoScope: 200, fppNoScope: 190, tppAim: 150, fppAim: 150, redDot: 145, x2: 125, x3: 105, x4: 90, x6: 65, x8: 50 },
    adsGyro: { tppNoScope: 215, fppNoScope: 205, tppAim: 160, fppAim: 160, redDot: 155, x2: 135, x3: 115, x4: 95, x6: 70, x8: 55 },
    freeLook: { tppCharVehicle: 110, parachute: 110, fppChar: 95 },
  },
  high: {
    camera: { tppNoScope: 135, fppNoScope: 125, tppAim: 88, fppAim: 88, redDot: 68, x2: 50, x3: 36, x4: 28, x6: 20, x8: 14 },
    ads: { tppNoScope: 135, fppNoScope: 125, tppAim: 88, fppAim: 88, redDot: 72, x2: 52, x3: 38, x4: 30, x6: 22, x8: 15 },
    gyro: { tppNoScope: 300, fppNoScope: 285, tppAim: 240, fppAim: 240, redDot: 230, x2: 200, x3: 170, x4: 140, x6: 95, x8: 72 },
    adsGyro: { tppNoScope: 320, fppNoScope: 300, tppAim: 255, fppAim: 255, redDot: 245, x2: 215, x3: 185, x4: 150, x6: 105, x8: 78 },
    freeLook: { tppCharVehicle: 140, parachute: 140, fppChar: 120 },
  },
  pro: {
    camera: { tppNoScope: 160, fppNoScope: 150, tppAim: 105, fppAim: 100, redDot: 80, x2: 60, x3: 44, x4: 34, x6: 24, x8: 18 },
    ads: { tppNoScope: 165, fppNoScope: 155, tppAim: 110, fppAim: 105, redDot: 88, x2: 65, x3: 48, x4: 38, x6: 27, x8: 20 },
    gyro: { tppNoScope: 380, fppNoScope: 360, tppAim: 300, fppAim: 290, redDot: 310, x2: 270, x3: 230, x4: 195, x6: 130, x8: 92 },
    adsGyro: { tppNoScope: 400, fppNoScope: 385, tppAim: 320, fppAim: 310, redDot: 340, x2: 295, x3: 250, x4: 215, x6: 145, x8: 105 },
    freeLook: { tppCharVehicle: 165, parachute: 160, fppChar: 140 },
  },
};

export interface BasicControlSettings {
  aimAssist: boolean;
  blockedSightWarning: boolean;
  boltActionMode: 'tap' | 'release';
  shotgunMode: 'tap' | 'release';
  peekFire: boolean;
  peekOpenScope: boolean;
  leanMode: 'tap' | 'hold' | 'mixed';
  peekMode: 'tap' | 'hold';
  cameraRotWhileLean: boolean;
  scopeMode: 'tap' | 'hold' | 'mixed';
  cameraRotWhileAds: boolean;
  quickScopeSwitch: boolean;
  cantedSightMode: 'use' | 'switch';
  focalLengthMode: 'tap' | 'hold';
  leftFireMode: 'always' | 'scope' | 'close';
  autoOpenDoors: boolean;
  playEmote: boolean;
  slideArena: boolean;
  healingPrompt: boolean;
  jumpClimb: 'combine' | 'separate';
  damageEffectColor: 'red' | 'green' | 'yellow';
}

export interface AdvancedControlSettings {
  universalMark: boolean;
  markAssist: boolean;
  headshotSound: boolean;
  fireModeDisplay: boolean;
  mergeCrouchProne: boolean;
  quickThrow: boolean;
  throwableWheel: boolean;
  throwConsumables: boolean;
  transparentUi: boolean;
  fppSwap: boolean;
  fppDynamicHolding: boolean;
  sprintSensitivity: number;
  markStyle: 'classic' | 'modern';
  sprintInterruptsPeek: boolean;
  mainScreenAudioMarkers: boolean;
  autoMarkHitLocation: boolean;
  continuouslyUseBandage: boolean;
  autoEquipMelee: boolean;
  horizontalSwipeAccel: boolean;
  autoReload: boolean;
  matchAutoRecord: boolean;
  deathReplay: boolean;
  highlightMoments: boolean;
}

export interface SensitivitySettings {
  presetTier: SensitivityPresetTier;
  overallScale: number;
  tdmSeparate: boolean;
  gyroMode: 'always' | 'scope' | 'off';
  gyroReverse: boolean;
  camera: ScopeSensitivityMap;
  ads: ScopeSensitivityMap;
  gyro: ScopeSensitivityMap;
  adsGyro: ScopeSensitivityMap;
  freeLook: FreeLookSensitivityMap;
}

export interface PickupSettings {
  autoPickup: boolean;
  autoPickupPistols: boolean;
  stopAutoPickupWhenListCollapsed: boolean;
  meds: boolean;
  armor: boolean;
  helmet: boolean;
  backpack: boolean;
  ammo: boolean;
  grenades: boolean;
  scopes: boolean;
  attachments: boolean;
  autoEquipBestScope: boolean;
  caps: {
    medkits: number;
    bandages: number;
    ammo556: number;
    ammo762: number;
    ammo45: number;
    ammo12g: number;
    ammo300: number;
    frags: number;
    smokes: number;
  };
}

export interface GraphicsSettings {
  tier: 'smooth' | 'balanced' | 'hd' | 'hdr' | 'uhd';
  fpsTier: 30 | 40 | 60 | 90 | 120;
  style: 'classic' | 'colorful' | 'realistic' | 'soft' | 'movie';
  brightness: number;
  renderScale: number;
  colorblindMode: 'normal' | 'deuteranopia' | 'protanopia' | 'tritanopia';
  notchSafeArea: boolean;
  autoAdjustGraphics: boolean;
  antiAliasing: 'close' | '2x' | '4x';
  showFps: boolean;
  batterySaver: boolean;
}

export interface CrosshairSettings {
  color: 'amber' | 'green' | 'cyan' | 'red' | 'white';
  hitColor: 'red' | 'green' | 'yellow' | 'cyan';
  size: number;
}

export interface AudioSettings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  uiVolume: number;
  voiceVolume: number;
  micVolume: number;
  teammateVolume: number;
  voiceChannel: 'team' | 'all';
  micMode: 'open' | 'ptt' | 'off';
  soundQuality: 'low' | 'high' | 'ultra';
  soundVisualization: boolean;
}

export interface VehicleControlSettings {
  layout: 1 | 2 | 3;
  cameraSensitivity: number;
  cameraRotationWhileDriving: boolean;
  autoGetIn: boolean;
  buttonScale: number;
  buttonOpacity: number;
}

export interface HudExtrasSettings {
  viewPerspective: 'tpp' | 'fpp';
  activeScope: ScopeMagnification;
  compassEnabled: boolean;
  minimapZoom: number;
  minimapOpacity: number;
  minimapNorthLock: boolean;
  buttonAutoSnap: boolean;
}

export interface VibrationSettings {
  enabled: boolean;
  intensity: 'light' | 'medium' | 'strong';
  shooting: boolean;
  damage: boolean;
  vehicle: boolean;
  footsteps: boolean;
  ui: boolean;
}

export interface PrivacySettings {
  hideOnlineStatus: boolean;
  hideMatchHistory: boolean;
  hideSeasonStats: boolean;
  hideTierBadge: boolean;
  allowFriendRequests: boolean;
  allowClanInvites: boolean;
  allowSpectators: boolean;
  allowSpawnIslandShare: boolean;
}

export interface LanguageRegionSettings {
  uiLanguage: 'en' | 'hi' | 'pahadi';
  voicePackLanguage: 'en' | 'hi' | 'pahadi';
  quickChatLanguage: 'en' | 'hi' | 'pahadi';
  serverRegion: 'in_himachal' | 'asia' | 'middle_east';
}

export interface NotificationSettings {
  friendOnline: boolean;
  teamInvite: boolean;
  matchStart: boolean;
  eventsRewards: boolean;
  clanWar: boolean;
}

export interface RankTierInfo {
  name: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Crown' | 'Ace' | 'Conqueror';
  minScore: number;
  colorHex: string;
}

export const RANK_TIERS: RankTierInfo[] = [
  { name: 'Bronze', minScore: 0, colorHex: '#cd7f32' },
  { name: 'Silver', minScore: 600, colorHex: '#cbd5e1' },
  { name: 'Gold', minScore: 1200, colorHex: '#f59e0b' },
  { name: 'Platinum', minScore: 1900, colorHex: '#22d3ee' },
  { name: 'Diamond', minScore: 2600, colorHex: '#3b82f6' },
  { name: 'Crown', minScore: 3400, colorHex: '#a855f7' },
  { name: 'Ace', minScore: 4200, colorHex: '#f43f5e' },
  { name: 'Conqueror', minScore: 5000, colorHex: '#fde047' },
];

export function computeRankTier(score: number): RankTierInfo {
  let matched = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (score >= tier.minScore) matched = tier;
  }
  return matched;
}

export interface FriendEntry {
  id: string;
  name: string;
  district: HimachalDistrict;
  level: number;
  status: 'online' | 'in_match' | 'offline';
}

export interface ClanInfo {
  id: string;
  name: string;
  tag: string;
  district: HimachalDistrict;
  level: number;
  membersCount: number;
  motto: string;
}

export interface MissionItem {
  id: string;
  title: string;
  cadence: 'Daily' | 'Weekly';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface GameSettings {
  quality: QualityTier;
  fpsCap: 30 | 60;
  snowEnabled: boolean;
  shadowsEnabled: boolean;
  lookSensitivity: number;
  scopeSensitivity: number;
  peekEnabled: boolean;
  peekMode: 'toggle' | 'hold';
  autoOpenDoors: boolean;
  autoLoot: boolean;
  masterVolume: number;
  voiceChannel: 'team' | 'all';
  micEnabled: boolean;
  voiceMuted: boolean;
  controlMode: 'auto' | 'mobile' | 'desktop';
  fingerPreset: FingerPreset;
  mobileLayout: Record<MobileControlId, ControlLayoutItem>;
  activeLayoutSlot: 0 | 1 | 2;
  layoutSlots: [
    Record<MobileControlId, ControlLayoutItem>,
    Record<MobileControlId, ControlLayoutItem>,
    Record<MobileControlId, ControlLayoutItem>,
  ];
  basic: BasicControlSettings;
  advanced: AdvancedControlSettings;
  sensitivity: SensitivitySettings;
  pickup: PickupSettings;
  graphics: GraphicsSettings;
  crosshair: CrosshairSettings;
  audio: AudioSettings;
  vehicle: VehicleControlSettings;
  hudExtras: HudExtrasSettings;
  vibration: VibrationSettings;
  privacy: PrivacySettings;
  language: LanguageRegionSettings;
  notifications: NotificationSettings;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  quality: typeof window !== 'undefined' && window.innerWidth < 900 ? 'lite' : 'balanced',
  fpsCap: 60,
  snowEnabled: true,
  shadowsEnabled: true,
  lookSensitivity: 1.0,
  scopeSensitivity: 0.75,
  peekEnabled: true,
  peekMode: 'toggle',
  autoOpenDoors: false,
  autoLoot: true,
  masterVolume: 0.85,
  voiceChannel: 'team',
  micEnabled: false,
  voiceMuted: false,
  controlMode: 'auto',
  fingerPreset: '4finger',
  mobileLayout: MOBILE_PRESET_LAYOUTS['4finger'],
  activeLayoutSlot: 0,
  layoutSlots: [
    MOBILE_PRESET_LAYOUTS['4finger'],
    MOBILE_PRESET_LAYOUTS['3finger'],
    MOBILE_PRESET_LAYOUTS['5finger'],
  ],
  basic: {
    aimAssist: true,
    blockedSightWarning: true,
    boltActionMode: 'tap',
    shotgunMode: 'tap',
    peekFire: true,
    peekOpenScope: false,
    leanMode: 'mixed',
    peekMode: 'tap',
    cameraRotWhileLean: true,
    scopeMode: 'tap',
    cameraRotWhileAds: true,
    quickScopeSwitch: true,
    cantedSightMode: 'switch',
    focalLengthMode: 'tap',
    leftFireMode: 'always',
    autoOpenDoors: false,
    playEmote: true,
    slideArena: true,
    healingPrompt: true,
    jumpClimb: 'separate',
    damageEffectColor: 'red',
  },
  advanced: {
    universalMark: true,
    markAssist: true,
    headshotSound: true,
    fireModeDisplay: true,
    mergeCrouchProne: false,
    quickThrow: true,
    throwableWheel: true,
    throwConsumables: false,
    transparentUi: false,
    fppSwap: true,
    fppDynamicHolding: true,
    sprintSensitivity: 72,
    markStyle: 'modern',
    sprintInterruptsPeek: false,
    mainScreenAudioMarkers: true,
    autoMarkHitLocation: true,
    continuouslyUseBandage: false,
    autoEquipMelee: false,
    horizontalSwipeAccel: true,
    autoReload: true,
    matchAutoRecord: false,
    deathReplay: true,
    highlightMoments: true,
  },
  sensitivity: {
    presetTier: 'high',
    overallScale: 100,
    tdmSeparate: false,
    gyroMode: 'scope',
    gyroReverse: false,
    ...SENSITIVITY_PRESETS.high,
  },
  pickup: {
    autoPickup: true,
    autoPickupPistols: false,
    stopAutoPickupWhenListCollapsed: false,
    meds: true,
    armor: true,
    helmet: true,
    backpack: true,
    ammo: true,
    grenades: true,
    scopes: true,
    attachments: true,
    autoEquipBestScope: true,
    caps: {
      medkits: 4,
      bandages: 8,
      ammo556: 220,
      ammo762: 200,
      ammo45: 180,
      ammo12g: 36,
      ammo300: 30,
      frags: 3,
      smokes: 3,
    },
  },
  graphics: {
    tier: typeof window !== 'undefined' && window.innerWidth < 900 ? 'smooth' : 'balanced',
    fpsTier: 60,
    style: 'colorful',
    brightness: 105,
    renderScale: 100,
    colorblindMode: 'normal',
    notchSafeArea: true,
    autoAdjustGraphics: false,
    antiAliasing: '2x',
    showFps: true,
    batterySaver: false,
  },
  crosshair: {
    color: 'amber',
    hitColor: 'red',
    size: 1.0,
  },
  audio: {
    masterVolume: 85,
    sfxVolume: 90,
    musicVolume: 55,
    uiVolume: 80,
    voiceVolume: 90,
    micVolume: 85,
    teammateVolume: 90,
    voiceChannel: 'team',
    micMode: 'ptt',
    soundQuality: 'high',
    soundVisualization: true,
  },
  vehicle: {
    layout: 1,
    cameraSensitivity: 100,
    cameraRotationWhileDriving: true,
    autoGetIn: false,
    buttonScale: 100,
    buttonOpacity: 90,
  },
  hudExtras: {
    viewPerspective: 'tpp',
    activeScope: 'red_dot',
    compassEnabled: true,
    minimapZoom: 100,
    minimapOpacity: 92,
    minimapNorthLock: true,
    buttonAutoSnap: false,
  },
  vibration: {
    enabled: true,
    intensity: 'medium',
    shooting: true,
    damage: true,
    vehicle: true,
    footsteps: false,
    ui: true,
  },
  privacy: {
    hideOnlineStatus: false,
    hideMatchHistory: false,
    hideSeasonStats: false,
    hideTierBadge: false,
    allowFriendRequests: true,
    allowClanInvites: true,
    allowSpectators: true,
    allowSpawnIslandShare: true,
  },
  language: {
    uiLanguage: 'en',
    voicePackLanguage: 'en',
    quickChatLanguage: 'en',
    serverRegion: 'in_himachal',
  },
  notifications: {
    friendOnline: true,
    teamInvite: true,
    matchStart: true,
    eventsRewards: true,
    clanWar: true,
  },
};

export function normalizeGameSettings(raw?: Partial<GameSettings> | null): GameSettings {
  const preset = raw?.fingerPreset && MOBILE_PRESET_LAYOUTS[raw.fingerPreset]
    ? raw.fingerPreset
    : DEFAULT_GAME_SETTINGS.fingerPreset;
  const presetLayout = MOBILE_PRESET_LAYOUTS[preset];
  const mergedMobileLayout = { ...presetLayout } as Record<MobileControlId, ControlLayoutItem>;
  if (raw?.mobileLayout) {
    for (const key of Object.keys(presetLayout) as MobileControlId[]) {
      if (raw.mobileLayout[key]) {
        mergedMobileLayout[key] = { ...presetLayout[key], ...raw.mobileLayout[key] };
      }
    }
  }
  const slotsRaw = raw?.layoutSlots;
  const slot0 = { ...mergedMobileLayout, ...(slotsRaw?.[0] ?? {}) };
  const slot1 = { ...MOBILE_PRESET_LAYOUTS['3finger'], ...(slotsRaw?.[1] ?? {}) };
  const slot2 = { ...MOBILE_PRESET_LAYOUTS['5finger'], ...(slotsRaw?.[2] ?? {}) };
  const activeSlot = raw?.activeLayoutSlot === 1 || raw?.activeLayoutSlot === 2 ? raw.activeLayoutSlot : 0;

  return {
    ...DEFAULT_GAME_SETTINGS,
    ...(raw ?? {}),
    fingerPreset: preset,
    mobileLayout: mergedMobileLayout,
    activeLayoutSlot: activeSlot,
    layoutSlots: [slot0, slot1, slot2],
    basic: { ...DEFAULT_GAME_SETTINGS.basic, ...(raw?.basic ?? {}) },
    advanced: { ...DEFAULT_GAME_SETTINGS.advanced, ...(raw?.advanced ?? {}) },
    sensitivity: {
      ...DEFAULT_GAME_SETTINGS.sensitivity,
      ...(raw?.sensitivity ?? {}),
      camera: { ...DEFAULT_GAME_SETTINGS.sensitivity.camera, ...(raw?.sensitivity?.camera ?? {}) },
      ads: { ...DEFAULT_GAME_SETTINGS.sensitivity.ads, ...(raw?.sensitivity?.ads ?? {}) },
      gyro: { ...DEFAULT_GAME_SETTINGS.sensitivity.gyro, ...(raw?.sensitivity?.gyro ?? {}) },
      adsGyro: { ...DEFAULT_GAME_SETTINGS.sensitivity.adsGyro, ...(raw?.sensitivity?.adsGyro ?? {}) },
      freeLook: { ...DEFAULT_GAME_SETTINGS.sensitivity.freeLook, ...(raw?.sensitivity?.freeLook ?? {}) },
    },
    pickup: {
      ...DEFAULT_GAME_SETTINGS.pickup,
      ...(raw?.pickup ?? {}),
      caps: { ...DEFAULT_GAME_SETTINGS.pickup.caps, ...(raw?.pickup?.caps ?? {}) },
    },
    graphics: { ...DEFAULT_GAME_SETTINGS.graphics, ...(raw?.graphics ?? {}) },
    crosshair: { ...DEFAULT_GAME_SETTINGS.crosshair, ...(raw?.crosshair ?? {}) },
    audio: { ...DEFAULT_GAME_SETTINGS.audio, ...(raw?.audio ?? {}) },
    vehicle: { ...DEFAULT_GAME_SETTINGS.vehicle, ...(raw?.vehicle ?? {}) },
    hudExtras: { ...DEFAULT_GAME_SETTINGS.hudExtras, ...(raw?.hudExtras ?? {}) },
    vibration: { ...DEFAULT_GAME_SETTINGS.vibration, ...(raw?.vibration ?? {}) },
    privacy: { ...DEFAULT_GAME_SETTINGS.privacy, ...(raw?.privacy ?? {}) },
    language: { ...DEFAULT_GAME_SETTINGS.language, ...(raw?.language ?? {}) },
    notifications: { ...DEFAULT_GAME_SETTINGS.notifications, ...(raw?.notifications ?? {}) },
  };
}

export function encodeShareCode(prefix: 'HR-SENS' | 'HR-HUD', data: unknown): string {
  try {
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return `${prefix}-${btoa(bin)}`;
  } catch {
    return `${prefix}-ERR`;
  }
}

export function decodeShareCode<T>(code: string, prefix: 'HR-SENS' | 'HR-HUD'): T | null {
  try {
    const clean = code.trim();
    if (!clean.startsWith(`${prefix}-`)) return null;
    const b64 = clean.slice(prefix.length + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

export type MatchModeId =
  | 'squad'
  | 'solo'
  | 'solo_vs_squad'
  | 'duo_vs_squad'
  | 'duo';

export interface MatchModeSpec {
  id: MatchModeId;
  label: string;
  shortLabel: string;
  playerTeamSize: number;
  enemyTeamSize: number;
  description: string;
}

export const MATCH_MODES: MatchModeSpec[] = [
  {
    id: 'squad',
    label: 'Squad vs Squad (4v4)',
    shortLabel: '4v4 Squad',
    playerTeamSize: 4,
    enemyTeamSize: 4,
    description: '4 players per squad battling 24 rival 4-man squads across Himachal Pradesh (100P).',
  },
  {
    id: 'solo',
    label: 'Solo vs Solo (1v1)',
    shortLabel: 'Solo 1v1',
    playerTeamSize: 1,
    enemyTeamSize: 1,
    description: 'Every warrior for themselves. Pure single-player 100-combatant survival.',
  },
  {
    id: 'solo_vs_squad',
    label: 'Solo vs Squad (1v4)',
    shortLabel: '1v4 Hardcore',
    playerTeamSize: 1,
    enemyTeamSize: 4,
    description: 'Drop alone against full 4-player coordinated enemy squads.',
  },
  {
    id: 'duo_vs_squad',
    label: 'Duo vs Squad (2v4)',
    shortLabel: '2v4 Duo-Squad',
    playerTeamSize: 2,
    enemyTeamSize: 4,
    description: '2-player partner team fighting against full 4-player squads.',
  },
  {
    id: 'duo',
    label: 'Duo vs Duo (2v2)',
    shortLabel: '2v2 Duo',
    playerTeamSize: 2,
    enemyTeamSize: 2,
    description: '50 pairs of 2-player teams with teammate knockdown & revive.',
  },
];

export type WeaponId =
  | 'akm47'
  | 'm416lite'
  | 'scarl'
  | 'ump45'
  | 'm249'
  | 's12k'
  | 'kar98k'
  | 'awm'
  | 'p92'
  | 'knife';

export type WeaponSlotKind = 'primary' | 'sidearm';

export interface EquippedWeaponSlots {
  slot1: WeaponId | null;
  slot2: WeaponId | null;
  slot3: WeaponId | null;
}

export type ActiveWeaponSlot = 0 | 1 | 2 | 3;

export type PetId = 'none' | 'snow_leopard' | 'parrot';
export type PetVariantId = 'default' | 'snow' | 'amber' | 'shadow' | 'ice' | 'gold' | 'tropical';

export interface PetVariantSpec {
  id: PetVariantId;
  label: string;
  bodyHex: number;
  scarfHex: number;
  accentHex: number;
  cssColor: string;
}

export interface PetSpec {
  id: Exclude<PetId, 'none'>;
  name: string;
  tagline: string;
  abilities: string[];
  animations: string[];
  variants: PetVariantSpec[];
}

export const PET_CATALOG: PetSpec[] = [
  {
    id: 'snow_leopard',
    name: 'Snow Leopard Cub',
    tagline: 'Loyal Himalayan mountain cub with blue expedition scarf & pack.',
    abilities: ['Spot nearby enemy footprints', 'Cheer emote on victory'],
    animations: ['Idle', 'Run', 'Jump', 'Sleep'],
    variants: [
      { id: 'snow', label: 'Snow', bodyHex: 0xe2e8f0, scarfHex: 0x1d4ed8, accentHex: 0x38bdf8, cssColor: '#e2e8f0' },
      { id: 'amber', label: 'Amber', bodyHex: 0xf59e0b, scarfHex: 0xb91c1c, accentHex: 0xfde047, cssColor: '#f59e0b' },
      { id: 'shadow', label: 'Shadow', bodyHex: 0x1e293b, scarfHex: 0x7c3aed, accentHex: 0xa855f7, cssColor: '#4c1d95' },
      { id: 'ice', label: 'Ice', bodyHex: 0xbae6fd, scarfHex: 0x0284c7, accentHex: 0x67e8f9, cssColor: '#38bdf8' },
    ],
  },
  {
    id: 'parrot',
    name: 'Himalayan Parrot',
    tagline: 'Vibrant aviator macaw with tactical goggles, scarf & wing animations.',
    abilities: ['Aerial Danger Alert chirp', 'Shoulder & lobby flight'],
    animations: ['Idle', 'Fly', 'Dance', 'Love'],
    variants: [
      { id: 'default', label: 'Default', bodyHex: 0xef4444, scarfHex: 0x1d4ed8, accentHex: 0xfacc15, cssColor: '#ef4444' },
      { id: 'snow', label: 'Snow', bodyHex: 0xe0f2fe, scarfHex: 0x0284c7, accentHex: 0x38bdf8, cssColor: '#bae6fd' },
      { id: 'gold', label: 'Gold', bodyHex: 0xf59e0b, scarfHex: 0xd97706, accentHex: 0xfef08a, cssColor: '#fbbf24' },
      { id: 'shadow', label: 'Shadow', bodyHex: 0x18181b, scarfHex: 0x7c3aed, accentHex: 0xc084fc, cssColor: '#6d28d9' },
      { id: 'tropical', label: 'Tropical', bodyHex: 0x22c55e, scarfHex: 0x0284c7, accentHex: 0xfacc15, cssColor: '#22c55e' },
    ],
  },
];

export type CharacterGenderCategory = 'boy' | 'girl' | 'man' | 'woman';

export type CreatureId =
  | 'commando'
  | 'yeti'
  | 'kullu_shera'
  | 'cyber_pahadi'
  | 'alpine_wolf'
  | 'boy_blue_hoodie'
  | 'boy_white_cap'
  | 'boy_gold_biker'
  | 'boy_jersey_pro'
  | 'boy_bandana'
  | 'girl_purple_tactical'
  | 'girl_pink_hoodie'
  | 'girl_cap_neon'
  | 'girl_pahadi_traditional'
  | 'girl_denim'
  | 'man_red_fury'
  | 'man_charcoal_suit'
  | 'woman_crimson_tactical'
  | 'woman_ranger';

export interface CreatureSpec {
  id: CreatureId;
  name: string;
  gender: CharacterGenderCategory;
  styleTag: string;
  tagline: string;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  skinToneHex: number;
  hairHex: number;
  hasShades?: boolean;
  hasCap?: boolean;
  headbandHex?: number;
  isFemale?: boolean;
  isDress?: boolean;
  cssAccent: string;
}

export const CREATURE_CATALOG: CreatureSpec[] = [
  // MEN & WOMEN (ALL STYLES)
  {
    id: 'man_red_fury',
    name: 'Shimla Red Fury',
    gender: 'man',
    styleTag: 'Street Rider',
    tagline: 'Fur-collar red & black tactical jacket with dark shades and cargo pants.',
    primaryHex: 0x18181b,
    secondaryHex: 0x27272a,
    accentHex: 0xdc2626,
    skinToneHex: 0xd9a17b,
    hairHex: 0x111827,
    hasShades: true,
    cssAccent: '#ef4444',
  },
  {
    id: 'woman_crimson_tactical',
    name: 'Kullu Crimson Striker',
    gender: 'woman',
    styleTag: 'Tactical Elite',
    tagline: 'Crimson & obsidian stealth rig with dark sunglasses and high ponytail.',
    primaryHex: 0x18181b,
    secondaryHex: 0x991b1b,
    accentHex: 0xf43f5e,
    skinToneHex: 0xe8b998,
    hairHex: 0x171717,
    hasShades: true,
    isFemale: true,
    cssAccent: '#f43f5e',
  },
  {
    id: 'man_charcoal_suit',
    name: 'Mall Road Agent',
    gender: 'man',
    styleTag: 'Executive Suit',
    tagline: 'Tailored charcoal three-piece suit, silk tie, tactical gloves & shades.',
    primaryHex: 0x27272a,
    secondaryHex: 0x18181b,
    accentHex: 0xe2e8f0,
    skinToneHex: 0xd8a07a,
    hairHex: 0x111827,
    hasShades: true,
    cssAccent: '#94a3b8',
  },
  {
    id: 'commando',
    name: 'Himachal Commando',
    gender: 'man',
    styleTag: 'Army Recon',
    tagline: 'Mountain infantry specialist with olive combat vest & tactical boonie.',
    primaryHex: 0x3f6212,
    secondaryHex: 0x1e293b,
    accentHex: 0x65a30d,
    skinToneHex: 0xd39872,
    hairHex: 0x1c1917,
    hasCap: true,
    cssAccent: '#65a30d',
  },
  {
    id: 'woman_ranger',
    name: 'Solan Alpine Ranger',
    gender: 'woman',
    styleTag: 'Field Scout',
    tagline: 'Olive ranger crop rig with cap, shades & reinforced knee armor.',
    primaryHex: 0x4d7c0f,
    secondaryHex: 0x365314,
    accentHex: 0xa3e635,
    skinToneHex: 0xe6b491,
    hairHex: 0x292524,
    hasShades: true,
    hasCap: true,
    isFemale: true,
    cssAccent: '#84cc16',
  },
  {
    id: 'kullu_shera',
    name: 'Kullu Shera',
    gender: 'man',
    styleTag: 'Royal Heritage',
    tagline: 'Warrior wearing traditional Kullu patti weave & crimson mountain cloak.',
    primaryHex: 0x991b1b,
    secondaryHex: 0x1e293b,
    accentHex: 0xdc2626,
    skinToneHex: 0xd69b75,
    hairHex: 0x18181b,
    hasCap: true,
    cssAccent: '#dc2626',
  },
  {
    id: 'cyber_pahadi',
    name: 'Cyber Nova',
    gender: 'woman',
    styleTag: 'Futuristic',
    tagline: 'Neon-visored high-altitude operative with sapphire hair & white armor.',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x1e293b,
    accentHex: 0x38bdf8,
    skinToneHex: 0xecc4a8,
    hairHex: 0x2563eb,
    isFemale: true,
    cssAccent: '#38bdf8',
  },
  {
    id: 'yeti',
    name: 'Manali Snow Jacket',
    gender: 'man',
    styleTag: 'Winter Ops',
    tagline: 'White & glacier-blue snow tactical jacket built for Lahaul-Spiti peaks.',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x1e293b,
    accentHex: 0x2563eb,
    skinToneHex: 0xd7a07d,
    hairHex: 0x111827,
    hasShades: true,
    cssAccent: '#2563eb',
  },
  {
    id: 'alpine_wolf',
    name: 'Kangra Gold Bomber',
    gender: 'man',
    styleTag: 'Puffer Style',
    tagline: 'Bright saffron-gold alpine puffer jacket with black combat pants & shades.',
    primaryHex: 0xf59e0b,
    secondaryHex: 0x18181b,
    accentHex: 0xfbbf24,
    skinToneHex: 0xd79f7b,
    hairHex: 0x18181b,
    hasShades: true,
    cssAccent: '#f59e0b',
  },

  // BOYS
  {
    id: 'boy_blue_hoodie',
    name: 'Blue Street Boy',
    gender: 'boy',
    styleTag: 'Cobalt Hoodie',
    tagline: 'Cobalt-blue athletic hoodie, dark tech cargos & white-blue sneakers.',
    primaryHex: 0x1d4ed8,
    secondaryHex: 0x0f172a,
    accentHex: 0x38bdf8,
    skinToneHex: 0xe0ac88,
    hairHex: 0x1e1b18,
    cssAccent: '#3b82f6',
  },
  {
    id: 'boy_white_cap',
    name: 'Solan Cap Boy',
    gender: 'boy',
    styleTag: 'Snow Hoodie',
    tagline: 'Crisp white hoodie, gold-badge cap & rugged mountain denim.',
    primaryHex: 0xf1f5f9,
    secondaryHex: 0x334155,
    accentHex: 0xf59e0b,
    skinToneHex: 0xdeb08c,
    hairHex: 0x292524,
    hasCap: true,
    cssAccent: '#e2e8f0',
  },
  {
    id: 'boy_gold_biker',
    name: 'Manali Gold Biker',
    gender: 'boy',
    styleTag: 'Biker Jacket',
    tagline: 'Black leather biker jacket with gold racing stripes and shades.',
    primaryHex: 0x18181b,
    secondaryHex: 0x27272a,
    accentHex: 0xfacc15,
    skinToneHex: 0xdca47e,
    hairHex: 0x111827,
    hasShades: true,
    cssAccent: '#eab308',
  },
  {
    id: 'boy_jersey_pro',
    name: 'Dharamshala Pro',
    gender: 'boy',
    styleTag: 'Esports Jersey',
    tagline: 'Pro tournament jersey in glacier white & royal blue trim.',
    primaryHex: 0xf8fafc,
    secondaryHex: 0x1e3a8a,
    accentHex: 0x2563eb,
    skinToneHex: 0xdca682,
    hairHex: 0x171717,
    cssAccent: '#60a5fa',
  },
  {
    id: 'boy_bandana',
    name: 'Kangra Bandana Boy',
    gender: 'boy',
    styleTag: 'Red Headband',
    tagline: 'Tactical vest over sleeveless tee with crimson warrior headband.',
    primaryHex: 0x3f3f46,
    secondaryHex: 0x27272a,
    accentHex: 0xdc2626,
    skinToneHex: 0xd3956e,
    hairHex: 0x111827,
    headbandHex: 0xdc2626,
    cssAccent: '#dc2626',
  },

  // GIRLS
  {
    id: 'girl_purple_tactical',
    name: 'Spiti Violet Girl',
    gender: 'girl',
    styleTag: 'Purple Striker',
    tagline: 'Violet-strap black crop rig with matching purple combat sneakers.',
    primaryHex: 0x1e1b2e,
    secondaryHex: 0x6d28d9,
    accentHex: 0xa855f7,
    skinToneHex: 0xebc0a2,
    hairHex: 0x1c1917,
    isFemale: true,
    cssAccent: '#a855f7',
  },
  {
    id: 'girl_pink_hoodie',
    name: 'Chamba Pink Girl',
    gender: 'girl',
    styleTag: 'Magenta Hoodie',
    tagline: 'Vibrant magenta cropped hoodie with black cargo straps.',
    primaryHex: 0xdb2777,
    secondaryHex: 0x18181b,
    accentHex: 0xf472b6,
    skinToneHex: 0xedc3a5,
    hairHex: 0x1c1917,
    isFemale: true,
    cssAccent: '#ec4899',
  },
  {
    id: 'girl_cap_neon',
    name: 'Kullu Neon Cap Girl',
    gender: 'girl',
    styleTag: 'Violet Cap',
    tagline: 'Street tactical cap, obsidian crop jacket & neon purple highlights.',
    primaryHex: 0x18181b,
    secondaryHex: 0x581c87,
    accentHex: 0xc084fc,
    skinToneHex: 0xe7b795,
    hairHex: 0x18181b,
    hasCap: true,
    isFemale: true,
    cssAccent: '#c084fc',
  },
  {
    id: 'girl_pahadi_traditional',
    name: 'Kinnaur Pahadi Queen',
    gender: 'girl',
    styleTag: 'Himachali Dress',
    tagline: 'Traditional Kullu-Kinnaur crimson & gold bordered pleated dress with topi.',
    primaryHex: 0x881337,
    secondaryHex: 0x18181b,
    accentHex: 0xf59e0b,
    skinToneHex: 0xeac0a1,
    hairHex: 0x18181b,
    hasCap: true,
    isFemale: true,
    isDress: true,
    cssAccent: '#be123c',
  },
  {
    id: 'girl_denim',
    name: 'Una Denim Girl',
    gender: 'girl',
    styleTag: 'Denim Crop',
    tagline: 'Blue cropped denim jacket over pink tee and black tactical pants.',
    primaryHex: 0x2563eb,
    secondaryHex: 0x1e293b,
    accentHex: 0xf472b6,
    skinToneHex: 0xebc1a3,
    hairHex: 0x292524,
    isFemale: true,
    cssAccent: '#38bdf8',
  },
];

export type AmmoCaliber = '7.62mm' | '5.56mm' | '.45 ACP' | '12 Gauge' | '.300 Mag' | '9mm' | 'Melee';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'AR' | 'SMG' | 'LMG' | 'Shotgun' | 'Sniper' | 'Pistol' | 'Melee';
  slotKind: WeaponSlotKind;
  caliber: AmmoCaliber;
  slot: number;
  damage: number;
  pellets?: number;
  fireRateMs: number;
  magSize: number;
  reloadMs: number;
  range: number;
  spread: number;
  scopeZoom: number;
  color: string;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  akm47: {
    id: 'akm47',
    name: 'AKM-47',
    category: 'AR',
    slotKind: 'primary',
    caliber: '7.62mm',
    slot: 1,
    damage: 25,
    fireRateMs: 118,
    magSize: 30,
    reloadMs: 1600,
    range: 155,
    spread: 0.02,
    scopeZoom: 36,
    color: '#b45309',
  },
  m416lite: {
    id: 'm416lite',
    name: 'M416 Tactical',
    category: 'AR',
    slotKind: 'primary',
    caliber: '5.56mm',
    slot: 2,
    damage: 20,
    fireRateMs: 90,
    magSize: 36,
    reloadMs: 1350,
    range: 165,
    spread: 0.012,
    scopeZoom: 34,
    color: '#334155',
  },
  scarl: {
    id: 'scarl',
    name: 'SCAR-L Desert',
    category: 'AR',
    slotKind: 'primary',
    caliber: '5.56mm',
    slot: 3,
    damage: 21,
    fireRateMs: 98,
    magSize: 30,
    reloadMs: 1400,
    range: 165,
    spread: 0.011,
    scopeZoom: 34,
    color: '#ca8a04',
  },
  ump45: {
    id: 'ump45',
    name: 'UMP45 SMG',
    category: 'SMG',
    slotKind: 'primary',
    caliber: '.45 ACP',
    slot: 4,
    damage: 17,
    fireRateMs: 74,
    magSize: 35,
    reloadMs: 1200,
    range: 110,
    spread: 0.024,
    scopeZoom: 42,
    color: '#475569',
  },
  m249: {
    id: 'm249',
    name: 'M249 LMG',
    category: 'LMG',
    slotKind: 'primary',
    caliber: '5.56mm',
    slot: 5,
    damage: 22,
    fireRateMs: 82,
    magSize: 100,
    reloadMs: 2400,
    range: 175,
    spread: 0.025,
    scopeZoom: 38,
    color: '#15803d',
  },
  s12k: {
    id: 's12k',
    name: 'S12K Shotgun',
    category: 'Shotgun',
    slotKind: 'primary',
    caliber: '12 Gauge',
    slot: 6,
    damage: 16,
    pellets: 5,
    fireRateMs: 380,
    magSize: 8,
    reloadMs: 1700,
    range: 48,
    spread: 0.065,
    scopeZoom: 48,
    color: '#7f1d1d',
  },
  kar98k: {
    id: 'kar98k',
    name: 'Kar98k',
    category: 'Sniper',
    slotKind: 'primary',
    caliber: '7.62mm',
    slot: 7,
    damage: 76,
    fireRateMs: 920,
    magSize: 5,
    reloadMs: 2000,
    range: 270,
    spread: 0.002,
    scopeZoom: 18,
    color: '#78350f',
  },
  awm: {
    id: 'awm',
    name: 'AWM Alpine',
    category: 'Sniper',
    slotKind: 'primary',
    caliber: '.300 Mag',
    slot: 8,
    damage: 105,
    fireRateMs: 1150,
    magSize: 5,
    reloadMs: 2200,
    range: 310,
    spread: 0.001,
    scopeZoom: 14,
    color: '#166534',
  },
  p92: {
    id: 'p92',
    name: 'P92 9mm Pistol',
    category: 'Pistol',
    slotKind: 'sidearm',
    caliber: '9mm',
    slot: 9,
    damage: 24,
    fireRateMs: 210,
    magSize: 15,
    reloadMs: 1150,
    range: 85,
    spread: 0.018,
    scopeZoom: 50,
    color: '#334155',
  },
  knife: {
    id: 'knife',
    name: 'Pahadi Knife',
    category: 'Melee',
    slotKind: 'sidearm',
    caliber: 'Melee',
    slot: 10,
    damage: 65,
    fireRateMs: 390,
    magSize: 0,
    reloadMs: 0,
    range: 3.1,
    spread: 0.05,
    scopeZoom: 60,
    color: '#94a3b8',
  },
};

export const PRIMARY_WEAPON_IDS: WeaponId[] = [
  'akm47',
  'm416lite',
  'scarl',
  'ump45',
  'm249',
  's12k',
  'kar98k',
  'awm',
];

export const ALL_WEAPON_IDS: WeaponId[] = [
  ...PRIMARY_WEAPON_IDS,
  'p92',
  'knife',
];

export interface DropZoneInfo {
  id: HimachalDistrict;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  elevationLabel: string;
  tier: 'High Loot' | 'Hot Drop' | 'Tactical';
}

// Single Unified Map: "Himachal Pradesh" covering all districts / states across the relief map
export const HIMACHAL_DROP_ZONES: DropZoneInfo[] = [
  {
    id: 'Shimla',
    name: 'Shimla Ridge',
    subtitle: 'Snow Base · Christ Church & Mall Road',
    x: 168,
    z: -152,
    elevationLabel: '2,276 m',
    tier: 'Hot Drop',
  },
  {
    id: 'Manali',
    name: 'Manali & Kullu',
    subtitle: 'Snowfall · Hadimba Temple & Solang Peaks',
    x: -172,
    z: -168,
    elevationLabel: '2,050 m',
    tier: 'High Loot',
  },
  {
    id: 'Kangra',
    name: 'Kangra Fort',
    subtitle: 'Ancient Stone Ramparts & Forest',
    x: -176,
    z: 36,
    elevationLabel: '733 m',
    tier: 'High Loot',
  },
  {
    id: 'Dharamshala',
    name: 'Dharamshala',
    subtitle: 'Dhauladhar Foothills & Cricket Ridge',
    x: -142,
    z: -42,
    elevationLabel: '1,457 m',
    tier: 'High Loot',
  },
  {
    id: 'Chamba',
    name: 'Chamba / Khajjiar',
    subtitle: 'North-West Alpine Meadows & Deodar Woods',
    x: -190,
    z: -102,
    elevationLabel: '1,920 m',
    tier: 'Tactical',
  },
  {
    id: 'LahaulSpiti',
    name: 'Lahaul-Spiti',
    subtitle: 'High-Altitude Snowy Keylong & Kaza Valley',
    x: 18,
    z: -188,
    elevationLabel: '3,800 m',
    tier: 'High Loot',
  },
  {
    id: 'Kinnaur',
    name: 'Kinnaur Kalpa',
    subtitle: 'Eastern Himalayan Apple Orchards & Cliffs',
    x: 196,
    z: -52,
    elevationLabel: '2,960 m',
    tier: 'Tactical',
  },
  {
    id: 'Mandi',
    name: 'Mandi Valley',
    subtitle: 'Beas River Heritage Bridge & Temple Town',
    x: 52,
    z: -48,
    elevationLabel: '764 m',
    tier: 'Hot Drop',
  },
  {
    id: 'Sujanpur',
    name: 'Sujanpur Tira',
    subtitle: 'Chaugan Meadow & Heritage Palace',
    x: 0,
    z: -12,
    elevationLabel: '562 m',
    tier: 'Hot Drop',
  },
  {
    id: 'Hamirpur',
    name: 'Hamirpur Ridge',
    subtitle: 'Pahadi Houses & Water Tower',
    x: 168,
    z: 48,
    elevationLabel: '790 m',
    tier: 'Tactical',
  },
  {
    id: 'Bilaspur',
    name: 'Bilaspur Lake',
    subtitle: 'Govind Sagar Reservoir & Foothill Camp',
    x: -72,
    z: 105,
    elevationLabel: '673 m',
    tier: 'Tactical',
  },
  {
    id: 'Una',
    name: 'Una Foothills',
    subtitle: 'Steel Bridge, Jeeps & Supply Depot',
    x: 6,
    z: 184,
    elevationLabel: '369 m',
    tier: 'Tactical',
  },
  {
    id: 'Solan',
    name: 'Solan / Sirmaur',
    subtitle: 'Southern Kasauli Pine Hills & Roads',
    x: 142,
    z: 165,
    elevationLabel: '1,550 m',
    tier: 'Tactical',
  },
];

export interface CosmeticItem {
  id: string;
  name: string;
  category: 'helmet' | 'outfit' | 'weapon';
  description: string;
  rarity: 'Free' | 'Epic' | 'Mythic';
  accentHex: string;
}

export const COSMETIC_CATALOG: CosmeticItem[] = [
  {
    id: 'default',
    name: 'Ranger Olive Kit',
    category: 'outfit',
    description: 'Standard Himalayan scout combat vest & olive helm.',
    rarity: 'Free',
    accentHex: '#4d7c0f',
  },
  {
    id: 'kullu_topi',
    name: 'Kullu Cap Combat Helm',
    category: 'helmet',
    description: 'Reinforced Level-3 helmet wrapped in traditional Kullu patti weave.',
    rarity: 'Epic',
    accentHex: '#dc2626',
  },
  {
    id: 'snow_leopard',
    name: 'Manali Snow Leopard',
    category: 'outfit',
    description: 'Alpine winter camouflage parka built for Shimla & Solang snow.',
    rarity: 'Mythic',
    accentHex: '#e2e8f0',
  },
  {
    id: 'shimla_crimson',
    name: 'Shimla Heritage Coat',
    category: 'outfit',
    description: 'Crimson-gold Victorian ridge trench inspired by Mall Road.',
    rarity: 'Epic',
    accentHex: '#b91c1c',
  },
  {
    id: 'kangra_obsidian',
    name: 'Kangra Slate Armor',
    category: 'weapon',
    description: 'Carved fort-stone obsidian armor & bronze firearm finish.',
    rarity: 'Epic',
    accentHex: '#d97706',
  },
];

// =========================================================================
// 7-CATEGORY SKIN SYSTEM & LEVEL 1-100 PROGRESSION (100% COINS / LEVEL BASED)
// =========================================================================
export type SkinCategory =
  | 'bag'
  | 'gun'
  | 'cap'
  | 'helmet'
  | 'outfit'
  | 'pants'
  | 'parachute';

export type SkinRarity = 'Common' | 'Rare' | 'Epic' | 'Mythic' | 'Conqueror';

export interface SkinItem {
  id: string;
  name: string;
  category: SkinCategory;
  rarity: SkinRarity;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  cssColor: string;
  unlockSource: 'starter' | 'level' | 'pass' | 'crate' | 'spin';
  unlockLevel?: number;
}

export interface EquippedSkins {
  bag: string;
  gun: string;
  cap: string;
  helmet: string;
  outfit: string;
  pants: string;
  parachute: string;
}

export const DEFAULT_EQUIPPED_SKINS: EquippedSkins = {
  bag: 'bag_ranger',
  gun: 'gun_factory',
  cap: 'cap_olive',
  helmet: 'helm_ranger',
  outfit: 'outfit_ranger',
  pants: 'pants_cargo',
  parachute: 'chute_snow_peak',
};

export const SKIN_CATEGORY_LABELS: Record<SkinCategory, string> = {
  outfit: 'Squad / Outfit',
  gun: 'Gun Skin',
  bag: 'Backpack Skin',
  helmet: 'Helmet Skin',
  cap: 'Cap Skin',
  pants: 'Pants & Belt',
  parachute: 'Parachute Skin',
};

export const ALL_SKIN_CATALOG: SkinItem[] = [
  // 1. OUTFIT / SQUAD SKINS
  { id: 'outfit_ranger', name: 'Himachal Ranger Olive', category: 'outfit', rarity: 'Common', primaryHex: 0x3f6212, secondaryHex: 0x1e293b, accentHex: 0x65a30d, cssColor: '#4d7c0f', unlockSource: 'starter' },
  { id: 'outfit_shimla_coat', name: 'Shimla Heritage Coat', category: 'outfit', rarity: 'Rare', primaryHex: 0x991b1b, secondaryHex: 0x1e293b, accentHex: 0xf59e0b, cssColor: '#b91c1c', unlockSource: 'level', unlockLevel: 5 },
  { id: 'outfit_snow_leopard', name: 'Manali Snow Leopard', category: 'outfit', rarity: 'Epic', primaryHex: 0xe2e8f0, secondaryHex: 0x475569, accentHex: 0x38bdf8, cssColor: '#cbd5e1', unlockSource: 'level', unlockLevel: 25 },
  { id: 'outfit_royal_shera', name: 'Kullu Royal Shera', category: 'outfit', rarity: 'Mythic', primaryHex: 0x7f1d1d, secondaryHex: 0x0f172a, accentHex: 0xfbbf24, cssColor: '#fbbf24', unlockSource: 'pass', unlockLevel: 40 },
  { id: 'outfit_spiti_phantom', name: 'Spiti Ice Phantom', category: 'outfit', rarity: 'Mythic', primaryHex: 0x0f172a, secondaryHex: 0x1e3a8a, accentHex: 0x22d3ee, cssColor: '#22d3ee', unlockSource: 'crate' },
  { id: 'outfit_conqueror_gold', name: 'Pahadi Conqueror Suit', category: 'outfit', rarity: 'Conqueror', primaryHex: 0x18181b, secondaryHex: 0x78350f, accentHex: 0xfde047, cssColor: '#eab308', unlockSource: 'level', unlockLevel: 100 },

  // 2. GUN SKINS
  { id: 'gun_factory', name: 'Standard Matte Steel', category: 'gun', rarity: 'Common', primaryHex: 0x27272a, secondaryHex: 0x18181b, accentHex: 0x64748b, cssColor: '#475569', unlockSource: 'starter' },
  { id: 'gun_beas_cobalt', name: 'Beas River Cobalt', category: 'gun', rarity: 'Rare', primaryHex: 0x1d4ed8, secondaryHex: 0x0f172a, accentHex: 0x38bdf8, cssColor: '#2563eb', unlockSource: 'level', unlockLevel: 10 },
  { id: 'gun_glacier_frost', name: 'Rohtang Glacier M4', category: 'gun', rarity: 'Epic', primaryHex: 0xe0f2fe, secondaryHex: 0x0284c7, accentHex: 0x7dd3fc, cssColor: '#38bdf8', unlockSource: 'crate' },
  { id: 'gun_kangra_gold', name: 'Kangra Pharaoh Gold', category: 'gun', rarity: 'Mythic', primaryHex: 0xd97706, secondaryHex: 0x18181b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'level', unlockLevel: 50 },
  { id: 'gun_chamba_neon', name: 'Chamba Cyber Dragon', category: 'gun', rarity: 'Mythic', primaryHex: 0x7c3aed, secondaryHex: 0x0f172a, accentHex: 0xf43f5e, cssColor: '#a855f7', unlockSource: 'spin' },
  { id: 'gun_deodar_emperor', name: 'Himalayan Bloodwood', category: 'gun', rarity: 'Conqueror', primaryHex: 0x991b1b, secondaryHex: 0x451a03, accentHex: 0xfde047, cssColor: '#dc2626', unlockSource: 'level', unlockLevel: 90 },

  // 3. BACKPACK SKINS
  { id: 'bag_ranger', name: 'Olive Field Pack', category: 'bag', rarity: 'Common', primaryHex: 0x365314, secondaryHex: 0x1e293b, accentHex: 0x84cc16, cssColor: '#4d7c0f', unlockSource: 'starter' },
  { id: 'bag_solang_alpine', name: 'Solang Alpine Rucksack', category: 'bag', rarity: 'Rare', primaryHex: 0x0369a1, secondaryHex: 0xe2e8f0, accentHex: 0x38bdf8, cssColor: '#0ea5e9', unlockSource: 'level', unlockLevel: 15 },
  { id: 'bag_kullu_weave', name: 'Kullu Heritage Pack', category: 'bag', rarity: 'Epic', primaryHex: 0xb91c1c, secondaryHex: 0x1e293b, accentHex: 0xfacc15, cssColor: '#ef4444', unlockSource: 'level', unlockLevel: 40 },
  { id: 'bag_obsidian_dragon', name: 'Obsidian Dragon Bag', category: 'bag', rarity: 'Mythic', primaryHex: 0x18181b, secondaryHex: 0x7f1d1d, accentHex: 0xf59e0b, cssColor: '#f59e0b', unlockSource: 'crate' },
  { id: 'bag_spiti_cyber', name: 'Spiti Neon Shell Bag', category: 'bag', rarity: 'Conqueror', primaryHex: 0x0f172a, secondaryHex: 0x4c1d95, accentHex: 0x22d3ee, cssColor: '#22d3ee', unlockSource: 'spin' },

  // 4. HELMET SKINS
  { id: 'helm_ranger', name: 'Standard Kevlar Helm', category: 'helmet', rarity: 'Common', primaryHex: 0x3f6212, secondaryHex: 0x1e293b, accentHex: 0x64748b, cssColor: '#4d7c0f', unlockSource: 'starter' },
  { id: 'helm_snow_visor', name: 'Kinnaur Frost Visor', category: 'helmet', rarity: 'Rare', primaryHex: 0xf1f5f9, secondaryHex: 0x334155, accentHex: 0x38bdf8, cssColor: '#e2e8f0', unlockSource: 'level', unlockLevel: 20 },
  { id: 'helm_flame_skull', name: 'Dharamshala Inferno', category: 'helmet', rarity: 'Epic', primaryHex: 0x18181b, secondaryHex: 0x991b1b, accentHex: 0xf97316, cssColor: '#f97316', unlockSource: 'level', unlockLevel: 60 },
  { id: 'helm_royal_spiti', name: 'Royal Golden Crown', category: 'helmet', rarity: 'Mythic', primaryHex: 0xd97706, secondaryHex: 0x27272a, accentHex: 0xfef08a, cssColor: '#fbbf24', unlockSource: 'pass', unlockLevel: 70 },
  { id: 'helm_conqueror', name: 'Conqueror Titanium', category: 'helmet', rarity: 'Conqueror', primaryHex: 0x0f172a, secondaryHex: 0x7c2d12, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'level', unlockLevel: 95 },

  // 5. CAP SKINS
  { id: 'cap_olive', name: 'Tactical Patrol Cap', category: 'cap', rarity: 'Common', primaryHex: 0x365314, secondaryHex: 0x1e293b, accentHex: 0xa3e635, cssColor: '#65a30d', unlockSource: 'starter' },
  { id: 'cap_kullu_topi', name: 'Himachali Kullu Topi', category: 'cap', rarity: 'Epic', primaryHex: 0xdc2626, secondaryHex: 0x1e293b, accentHex: 0xfacc15, cssColor: '#dc2626', unlockSource: 'level', unlockLevel: 2 },
  { id: 'cap_bushahr_royal', name: 'Kinnauri Green Topi', category: 'cap', rarity: 'Rare', primaryHex: 0x15803d, secondaryHex: 0x1e293b, accentHex: 0xfde047, cssColor: '#16a34a', unlockSource: 'level', unlockLevel: 12 },
  { id: 'cap_manali_beanie', name: 'Manali Wool Beanie', category: 'cap', rarity: 'Epic', primaryHex: 0x0284c7, secondaryHex: 0xf8fafc, accentHex: 0x38bdf8, cssColor: '#38bdf8', unlockSource: 'crate' },
  { id: 'cap_gold_beret', name: 'General Gold Beret', category: 'cap', rarity: 'Mythic', primaryHex: 0x7f1d1d, secondaryHex: 0xd97706, accentHex: 0xfef08a, cssColor: '#eab308', unlockSource: 'spin' },

  // 6. PANTS & BELT SKINS ("pent cilt")
  { id: 'pants_cargo', name: 'Olive Cargo & Leather Belt', category: 'pants', rarity: 'Common', primaryHex: 0x334155, secondaryHex: 0x451a03, accentHex: 0xd97706, cssColor: '#475569', unlockSource: 'starter' },
  { id: 'pants_snow_camo', name: 'Solang Snow Pants & White Belt', category: 'pants', rarity: 'Rare', primaryHex: 0xcbd5e1, secondaryHex: 0x1e293b, accentHex: 0x38bdf8, cssColor: '#94a3b8', unlockSource: 'level', unlockLevel: 18 },
  { id: 'pants_crimson_gold', name: 'Crimson Tactical & Gold Buckle', category: 'pants', rarity: 'Epic', primaryHex: 0x450a0a, secondaryHex: 0x78350f, accentHex: 0xfbbf24, cssColor: '#b91c1c', unlockSource: 'level', unlockLevel: 35 },
  { id: 'pants_obsidian_neon', name: 'Cyber Pahadi & Neon Belt', category: 'pants', rarity: 'Mythic', primaryHex: 0x0f172a, secondaryHex: 0x312e81, accentHex: 0x22d3ee, cssColor: '#06b6d4', unlockSource: 'crate' },
  { id: 'pants_conqueror_silk', name: 'Conqueror Armored Greaves', category: 'pants', rarity: 'Conqueror', primaryHex: 0x18181b, secondaryHex: 0x92400e, accentHex: 0xfde047, cssColor: '#facc15', unlockSource: 'level', unlockLevel: 80 },

  // 7. PARACHUTE SKINS ("Himachal Edition + Premium")
  { id: 'chute_snow_peak', name: 'Snow Peak Canopy', category: 'parachute', rarity: 'Epic', primaryHex: 0x1d4ed8, secondaryHex: 0xf8fafc, accentHex: 0x38bdf8, cssColor: '#2563eb', unlockSource: 'starter' },
  { id: 'chute_pine_forest', name: 'Pine Forest Canopy', category: 'parachute', rarity: 'Rare', primaryHex: 0x15803d, secondaryHex: 0xfacc15, accentHex: 0x4ade80, cssColor: '#16a34a', unlockSource: 'starter' },
  { id: 'chute_temple_view', name: 'Temple View Sunset', category: 'parachute', rarity: 'Epic', primaryHex: 0xea580c, secondaryHex: 0xfef08a, accentHex: 0xf97316, cssColor: '#ea580c', unlockSource: 'starter' },
  { id: 'chute_night_hills', name: 'Night Hills Aurora', category: 'parachute', rarity: 'Mythic', primaryHex: 0x4c1d95, secondaryHex: 0x1e1b4b, accentHex: 0x22d3ee, cssColor: '#7c3aed', unlockSource: 'starter' },
  { id: 'chute_amber', name: 'Himachal Sunset Canopy', category: 'parachute', rarity: 'Common', primaryHex: 0xf59e0b, secondaryHex: 0x1e293b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'starter' },
  { id: 'chute_glacier', name: 'Dhauladhar Ice Wing', category: 'parachute', rarity: 'Rare', primaryHex: 0x0284c7, secondaryHex: 0xf8fafc, accentHex: 0x38bdf8, cssColor: '#38bdf8', unlockSource: 'level', unlockLevel: 8 },
  { id: 'chute_kullu_tricolor', name: 'Kullu Patti Festival Chute', category: 'parachute', rarity: 'Epic', primaryHex: 0xdc2626, secondaryHex: 0xfacc15, accentHex: 0x16a34a, cssColor: '#ef4444', unlockSource: 'level', unlockLevel: 30 },
  { id: 'chute_phoenix', name: 'Shimla Crimson Phoenix', category: 'parachute', rarity: 'Mythic', primaryHex: 0x991b1b, secondaryHex: 0x18181b, accentHex: 0xf97316, cssColor: '#f97316', unlockSource: 'pass', unlockLevel: 20 },
  { id: 'chute_galaxy', name: 'Spiti Starlight Canopy', category: 'parachute', rarity: 'Mythic', primaryHex: 0x4c1d95, secondaryHex: 0x0f172a, accentHex: 0x22d3ee, cssColor: '#a855f7', unlockSource: 'spin' },
  { id: 'chute_conqueror', name: 'Golden Eagle Conqueror', category: 'parachute', rarity: 'Conqueror', primaryHex: 0xd97706, secondaryHex: 0x0f172a, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'level', unlockLevel: 75 },
];

export const MAX_LEVEL = 100;
export const ROYAL_PASS_COST = 1200;
export const CLASSIC_CRATE_COST = 120;
export const PREMIUM_CRATE_COST = 300;
export const SPIN_UNIT_COST = 80;

// Hard XP curve so earning Levels 1..100 takes real skill and matches
export function xpForLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return Math.floor(450 + Math.pow(lv, 1.85) * 32);
}

export function computeLevelProgress(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < MAX_LEVEL) {
    const needed = xpForLevel(level);
    if (remaining < needed) {
      return { level, xpIntoLevel: remaining, xpForNextLevel: needed };
    }
    remaining -= needed;
    level += 1;
  }
  const capNeed = xpForLevel(MAX_LEVEL);
  return { level: MAX_LEVEL, xpIntoLevel: capNeed, xpForNextLevel: capNeed };
}

export interface MatchTierSpec {
  id: 'rookie' | 'veteran' | 'ace' | 'conqueror';
  name: string;
  minLevel: number;
  maxLevel: number;
  botAccuracy: number; // probability of hit
  botReactionMs: number;
  botArmor: number;
  badgeColor: string;
}

export const MATCH_TIERS: MatchTierSpec[] = [
  { id: 'rookie', name: 'Rookie Valley', minLevel: 1, maxLevel: 15, botAccuracy: 0.22, botReactionMs: 950, botArmor: 20, badgeColor: '#38bdf8' },
  { id: 'veteran', name: 'Veteran Ridge', minLevel: 16, maxLevel: 35, botAccuracy: 0.30, botReactionMs: 780, botArmor: 40, badgeColor: '#10b981' },
  { id: 'ace', name: 'Ace Peaks', minLevel: 36, maxLevel: 65, botAccuracy: 0.39, botReactionMs: 620, botArmor: 65, badgeColor: '#f59e0b' },
  { id: 'conqueror', name: 'Conqueror Summit', minLevel: 66, maxLevel: 100, botAccuracy: 0.48, botReactionMs: 480, botArmor: 85, badgeColor: '#f43f5e' },
];

export function getMatchTierForLevel(level: number): MatchTierSpec {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return (
    MATCH_TIERS.find((t) => lv >= t.minLevel && lv <= t.maxLevel) ??
    MATCH_TIERS[0]
  );
}

export interface LevelRewardInfo {
  level: number;
  coins: number;
  skinId?: string;
  passBonusCoins: number;
  passSkinId?: string;
}

export function getLevelMilestoneReward(level: number): LevelRewardInfo {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const freeSkin = ALL_SKIN_CATALOG.find(
    (s) => s.unlockSource === 'level' && s.unlockLevel === lv
  );
  const passSkin = ALL_SKIN_CATALOG.find(
    (s) => s.unlockSource === 'pass' && s.unlockLevel === lv
  );
  return {
    level: lv,
    coins: 90 + lv * 14,
    skinId: freeSkin?.id,
    passBonusCoins: lv % 5 === 0 ? 150 + lv * 8 : 60,
    passSkinId: passSkin?.id,
  };
}

export function normalizeEquippedSkins(
  partial?: Partial<EquippedSkins> | null
): EquippedSkins {
  return {
    bag: partial?.bag ?? DEFAULT_EQUIPPED_SKINS.bag,
    gun: partial?.gun ?? DEFAULT_EQUIPPED_SKINS.gun,
    cap: partial?.cap ?? DEFAULT_EQUIPPED_SKINS.cap,
    helmet: partial?.helmet ?? DEFAULT_EQUIPPED_SKINS.helmet,
    outfit: partial?.outfit ?? DEFAULT_EQUIPPED_SKINS.outfit,
    pants: partial?.pants ?? DEFAULT_EQUIPPED_SKINS.pants,
    parachute: partial?.parachute ?? DEFAULT_EQUIPPED_SKINS.parachute,
  };
}

export interface ZoneStageConfig {
  stage: 1 | 2 | 3 | 4;
  startSec: number;
  endSec: number;
  startRadius: number;
  endRadius: number;
  dpsOutside: number;
  label: string;
}

// 4x4 km Himachal Map Scale + 10-Minute (600s) match across 4 shrinking zones (2:30 each)
export const MAP_SIZE_KM = 4;
export const PLANE_DURATION_SEC = 38;
export const PLANE_JUMP_LOCK_SEC = 10;

export const ZONE_SCHEDULE_10MIN: ZoneStageConfig[] = [
  { stage: 1, startSec: 0, endSec: 150, startRadius: 345, endRadius: 175, dpsOutside: 2.2, label: 'Zone 1 / 4' },
  { stage: 2, startSec: 150, endSec: 300, startRadius: 175, endRadius: 108, dpsOutside: 5.5, label: 'Zone 2 / 4' },
  { stage: 3, startSec: 300, endSec: 450, startRadius: 108, endRadius: 52, dpsOutside: 10.5, label: 'Zone 3 / 4' },
  { stage: 4, startSec: 450, endSec: 600, startRadius: 52, endRadius: 14, dpsOutside: 22.0, label: 'Final Zone 4 / 4' },
];

export interface VoicePackLine {
  id: string;
  label: string;
  text: string;
}

export const VOICE_PACK_LINES: VoicePackLine[] = [
  { id: 'enemies', label: 'Enemies Ahead!', text: 'Enemies spotted ahead! Watch the ridge!' },
  { id: 'help', label: 'Help / Revive!', text: 'I need backup! Please revive me quick!' },
  { id: 'zone', label: 'Move to Safe Zone', text: 'Blue zone closing! Push inside the safe circle!' },
  { id: 'loot', label: 'Loot & Car Here', text: 'Good guns, bag, and car right here!' },
  { id: 'push', label: 'Squad Push!', text: 'Full squad push together on my mark!' },
  { id: 'medic', label: 'Need Medkit', text: 'Low health, anyone have a medical kit?' },
];

export interface PlayerSearchEntry {
  id: string;
  name: string;
  district: HimachalDistrict;
  level: number;
  wins: number;
  kills: number;
}

export interface SquadInviteItem {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  roomCode: string;
  matchMode: MatchModeId;
  createdAt: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  provider: AuthProvider;
  district: HimachalDistrict;
  registered: boolean;
  level: number;
  xp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  coins: number;
  royalPassUnlocked: boolean;
  unlockedSkins: string[];
  equippedSkins: EquippedSkins;
  ownedSkins: string[];
  equippedSkin: string;
  creatureId: CreatureId;
  preferredWeapon: WeaponId;
  equippedPet: PetId;
  equippedPetVariant: PetVariantId;
  faceDataUrl?: string;
  wins: number;
  kills: number;
  matches: number;
}

export interface LeaderboardEntry {
  id: string;
  playerId: string;
  name: string;
  district: HimachalDistrict;
  provider: AuthProvider;
  level?: number;
  score: number;
  kills: number;
  wins: number;
  matches: number;
  updatedAt: string;
}

export interface RemoteActorState {
  id: string;
  teamId: string;
  name: string;
  district: HimachalDistrict;
  skinId: string;
  equippedSkins?: Partial<EquippedSkins>;
  level?: number;
  creatureId: CreatureId;
  equippedPet?: PetId;
  equippedPetVariant?: PetVariantId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  armor: number;
  alive: boolean;
  knocked: boolean;
  bleedHp: number;
  parachuting: boolean;
  inPlane: boolean;
  posture: PlayerPosture;
  inVehicleId: string | null;
  weapon: WeaponId;
  peekLean: number;
  kills: number;
  damageDealt?: number;
}

export interface IndoorSpot {
  x: number;
  y: number;
  z: number;
  kind?: 'house_1f' | 'house_2f' | 'warehouse' | 'tower';
}

export interface MatchWinnerMember {
  id: string;
  name: string;
  kills: number;
  damageDealt: number;
  alive: boolean;
  isMvp: boolean;
  isLocal: boolean;
  creatureId?: CreatureId;
  skinId?: string;
  equippedSkins?: Partial<EquippedSkins>;
}

export interface MatchEndResult {
  won: boolean;
  kills: number;
  damageDealt?: number;
  placement: number;
  winnerName: string;
  mvpName?: string;
  mvpKills?: number;
  mvpDamage?: number;
  winningTeam?: MatchWinnerMember[];
  medals?: string[];
  isTdm?: boolean;
}

export interface VehicleState {
  id: string;
  kind: 'thar' | 'uaz' | 'buggy';
  x: number;
  y: number;
  z: number;
  yaw: number;
  driverId: string | null;
}

export type LootKind =
  | WeaponId
  | 'medkit'
  | 'firstaid'
  | 'bandage'
  | 'cooldrink'
  | 'painkiller'
  | 'armor'
  | 'vest1'
  | 'vest2'
  | 'vest3'
  | 'helmet'
  | 'helmet1'
  | 'helmet2'
  | 'helmet3'
  | 'ammo'
  | 'frag'
  | 'smoke'
  | 'bag1'
  | 'bag2'
  | 'bag3'
  | 'scope4x'
  | 'comp'
  | 'extmag'
  | 'death_box';

export interface DeathLootPayload {
  victimName: string;
  weapon: WeaponId | null;
  ammo: number;
  medkits: number;
  armorBoost: number;
  bagLevel: number;
}

export interface LootNodeState {
  id: string;
  kind: LootKind;
  x: number;
  y?: number;
  z: number;
  claimed: boolean;
  deathLoot?: DeathLootPayload;
}

export interface DoorSyncState {
  id: string;
  open: boolean;
}

export interface AirDropState {
  id: string;
  x: number;
  y: number;
  z: number;
  targetY: number;
  landed: boolean;
  looted: boolean;
  parachuteOpen: boolean;
  zoneStage: 1 | 2 | 3 | 4;
}

export interface RedZoneState {
  active: boolean;
  x: number;
  z: number;
  radius: number;
  countdownSec: number;
  timerSec: number;
}

export interface FootprintRadarItem {
  angleRelRad: number;
  distM: number;
  kind: 'footstep' | 'gunfire' | 'vehicle';
  x: number;
  z: number;
}

export interface KillEffectEvent {
  id: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  timestamp: number;
}

export interface RoomSnapshot {
  roomId: string;
  mapName: 'Himachal Pradesh';
  mode: MatchModeId;
  matchTierName?: string;
  targetLevel?: number;
  matchPhase: MatchPhase;
  phaseCountdownSec: number;
  planeProgress: number; // 0..1 along 1400m flight
  planeDistanceM: number; // 0..1400
  planeStartX: number;
  planeStartZ: number;
  planeEndX: number;
  planeEndZ: number;
  planeX: number;
  planeY: number;
  planeZ: number;
  planeYaw: number;
  playersInPlane: number;
  phase: 'active' | 'ended';
  aliveCount: number;
  totalCount: number;
  zoneStage: 1 | 2 | 3 | 4;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  nextZoneX: number;
  nextZoneZ: number;
  nextZoneRadius: number;
  airdrops: AirDropState[];
  redZone: RedZoneState;
  elapsedSec: number;
  remainingSec: number;
  actors: RemoteActorState[];
  vehicles: VehicleState[];
  doors: DoorSyncState[];
  winnerId: string | null;
  winnerName: string | null;
  mvpName?: string | null;
  mvpKills?: number;
  mvpDamage?: number;
  winningTeam?: MatchWinnerMember[];
  medals?: string[];
}

export interface KillFeedItem {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  timestamp: number;
}

export interface VoiceChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  teamId: string;
  channel: 'all' | 'team';
  text: string;
  timestamp: number;
}
