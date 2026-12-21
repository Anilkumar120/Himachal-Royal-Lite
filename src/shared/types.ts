export type HimachalDistrict =
  | 'Shimla'
  | 'Manali'
  | 'Kangra'
  | 'Chamba'
  | 'Hamirpur'
  | 'Una'
  | 'Mandi'
  | 'Bilaspur'
  | 'Solan'
  | 'Sirmaur'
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
    badge: '100P · 14m',
    description: 'Full 12-district Himachal Pradesh Battle Royale with C-130 plane, 4 blue zones & airdrops.',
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

export type ScopeMagnification =
  | 'iron'
  | 'red_dot'
  | 'holo'
  | '2x'
  | '3x'
  | '4x'
  | '6x'
  | '8x'
  | '15x';

export interface ScopeMagnificationSpec {
  id: ScopeMagnification;
  label: string;
  fov: number;
}

export const SCOPE_MAGNIFICATIONS: ScopeMagnificationSpec[] = [
  { id: 'iron', label: 'Iron', fov: 46 },
  { id: 'red_dot', label: 'Red Dot', fov: 40 },
  { id: 'holo', label: 'Holo', fov: 38 },
  { id: '2x', label: '2x', fov: 30 },
  { id: '3x', label: '3x', fov: 22 },
  { id: '4x', label: '4x', fov: 17 },
  { id: '6x', label: '6x', fov: 12 },
  { id: '8x', label: '8x', fov: 9 },
  { id: '15x', label: '15x', fov: 5.5 },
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
    frag: { id: 'frag', label: 'Frag', xPct: 6, yPct: 47, scale: 0.8, opacity: 0.88, visible: true },
    smoke: { id: 'smoke', label: 'Smoke', xPct: 6, yPct: 59, scale: 0.8, opacity: 0.88, visible: true },
    sprint_lock: { id: 'sprint_lock', label: 'Sprint', xPct: 14, yPct: 54, scale: 0.78, opacity: 0.85, visible: true },
    fpp_tpp: { id: 'fpp_tpp', label: 'FPP', xPct: 65, yPct: 71, scale: 0.84, opacity: 0.88, visible: true },
    canted: { id: 'canted', label: 'Canted', xPct: 93, yPct: 33, scale: 0.82, opacity: 0.88, visible: true },
    quick_scope: { id: 'quick_scope', label: 'Scope+', xPct: 85, yPct: 33, scale: 0.82, opacity: 0.88, visible: true },
    slide: { id: 'slide', label: 'Slide', xPct: 65, yPct: 85, scale: 0.84, opacity: 0.85, visible: true },
    mark: { id: 'mark', label: 'Mark', xPct: 64, yPct: 31, scale: 0.8, opacity: 0.88, visible: true },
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
    molotovs?: number;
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

export type EmoteId =
  | 'fire_attitude'
  | 'disco_groove'
  | 'backflip_gun'
  | 'salute'
  | 'victory_dance'
  | 'clap'
  | 'wave'
  | 'flex'
  | 'pushups'
  | 'penguin_glide'
  | 'frost_crown'
  | 'snowboard_shred'
  | 'blizzard_howl'
  | 'blade_katana'
  | 'champion_mvp';

export interface EmoteSpec {
  id: EmoteId;
  name: string;
  shortLabel: string;
  durationSec: number;
  accentHex: string;
  isNew41?: boolean;
}

export const EMOTE_CATALOG: EmoteSpec[] = [
  { id: 'fire_attitude', name: '4.4 Blazing Attitude', shortLabel: 'Fire Swag', durationSec: 3.4, accentHex: '#f97316', isNew41: true },
  { id: 'disco_groove', name: '4.4 Pahadi Disco', shortLabel: 'Pro Dance', durationSec: 3.6, accentHex: '#ec4899', isNew41: true },
  { id: 'backflip_gun', name: '4.4 Gun Backflip', shortLabel: 'Backflip', durationSec: 2.6, accentHex: '#fb923c', isNew41: true },
  { id: 'penguin_glide', name: '4.4 Penguin Glide', shortLabel: 'Penguin', durationSec: 3.4, accentHex: '#38bdf8', isNew41: true },
  { id: 'frost_crown', name: '4.4 Frost Throne', shortLabel: 'Frost King', durationSec: 3.2, accentHex: '#60a5fa', isNew41: true },
  { id: 'snowboard_shred', name: '4.4 Alpine Shred', shortLabel: 'Shred', durationSec: 3.0, accentHex: '#22d3ee', isNew41: true },
  { id: 'blizzard_howl', name: '4.4 Yeti Howl', shortLabel: 'Yeti Roar', durationSec: 2.6, accentHex: '#a78bfa', isNew41: true },
  { id: 'blade_katana', name: '4.4 Blade Flourish', shortLabel: 'Katana', durationSec: 2.8, accentHex: '#f43f5e', isNew41: true },
  { id: 'champion_mvp', name: '4.4 MVP Trophy', shortLabel: 'MVP', durationSec: 3.4, accentHex: '#fbbf24', isNew41: true },
  { id: 'salute', name: 'Tactical Salute', shortLabel: 'Salute', durationSec: 2.2, accentHex: '#f59e0b' },
  { id: 'victory_dance', name: 'Pahadi Bhangra', shortLabel: 'Dance', durationSec: 3.2, accentHex: '#22c55e' },
  { id: 'clap', name: 'Bravo Clap', shortLabel: 'Clap', durationSec: 2.4, accentHex: '#38bdf8' },
  { id: 'wave', name: 'Squad Wave', shortLabel: 'Wave', durationSec: 2.2, accentHex: '#a855f7' },
  { id: 'flex', name: 'Mountain Flex', shortLabel: 'Flex', durationSec: 2.5, accentHex: '#ef4444' },
  { id: 'pushups', name: 'Commando Drop', shortLabel: 'Push-Up', durationSec: 3.0, accentHex: '#eab308' },
];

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
      molotovs: 2,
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

export type WeaponCategory =
  | 'AR'
  | 'SMG'
  | 'SR'
  | 'DMR'
  | 'SG'
  | 'LMG'
  | 'Pistol'
  | 'Special'
  | 'Melee';

export type WeaponId =
  // 1. Assault Rifles (13)
  | 'm416lite'
  | 'm16a4'
  | 'scarl'
  | 'akm47'
  | 'groza'
  | 'aug'
  | 'qbz'
  | 'beryl_m762'
  | 'mk47'
  | 'g36c'
  | 'famas'
  | 'ace32'
  | 'honey_badger'
  // 2. Submachine Guns (8)
  | 'uzi'
  | 'ump45'
  | 'vector'
  | 'thompson'
  | 'pp19_bizon'
  | 'mp5k'
  | 'p90'
  | 'js9'
  // 3. Sniper Rifles (7)
  | 'kar98k'
  | 'm24'
  | 'awm'
  | 'win94'
  | 'mosin_nagant'
  | 'amr'
  | 'dsr'
  // 4. Designated Marksman Rifles (7)
  | 'sks'
  | 'mini14'
  | 'slr'
  | 'vss'
  | 'mk14'
  | 'qbu'
  | 'mk12'
  // 5. Shotguns (6)
  | 's686'
  | 's1897'
  | 's12k'
  | 'dbs'
  | 'm1014'
  | 'ns2000'
  // 6. Light Machine Guns (3)
  | 'm249'
  | 'dp28'
  | 'mg3'
  // 7. Pistols / Handguns (7)
  | 'p92'
  | 'p1911'
  | 'p18c'
  | 'r1895'
  | 'r45'
  | 'deagle'
  | 'skorpion'
  // 8. Special Weapons (5)
  | 'flare_gun'
  | 'crossbow'
  | 'tactical_crossbow'
  | 'sawed_off'
  | 'dual_mp7'
  // 9. Melee Weapons (5 + legacy knife alias)
  | 'pan'
  | 'machete'
  | 'crowbar'
  | 'sickle'
  | 'dagger'
  | 'knife';

export type WeaponSlotKind = 'primary' | 'sidearm';

export interface EquippedWeaponSlots {
  slot1: WeaponId | null;
  slot2: WeaponId | null;
  slot3: WeaponId | null;
}

export type ActiveWeaponSlot = 0 | 1 | 2 | 3;

export type PetId =
  | 'none'
  | 'bastet_cat'
  | 'frost_kitty'
  | 'mini_dino'
  | 'astro_bot'
  | 'snow_leopard'
  | 'parrot'
  | 'flamingo'
  | 'stork'
  | 'cyber_mech'
  | 'himalayan_pony';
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
  glbModel: string;
  tagline: string;
  abilities: string[];
  animations: string[];
  variants: PetVariantSpec[];
}

export const PET_CATALOG: PetSpec[] = [
  {
    id: 'bastet_cat',
    name: 'Royal Bastet Cat',
    glbModel: 'BastetCat.3d',
    tagline: 'Sleek obsidian Egyptian temple cat with gilded turquoise collar & amber slit eyes.',
    abilities: ['Pharaoh Lobby Aura', 'Alert chirp on nearby loot'],
    animations: ['Idle', 'Jump', 'Dance', 'Love'],
    variants: [
      { id: 'default', label: 'Obsidian Gold', bodyHex: 0x17181d, scarfHex: 0xe6b83a, accentHex: 0x2dd4bf, cssColor: '#1f2937' },
      { id: 'snow', label: 'Alabaster', bodyHex: 0xf1f5f9, scarfHex: 0xd97706, accentHex: 0x38bdf8, cssColor: '#e2e8f0' },
      { id: 'gold', label: 'Sun Gilded', bodyHex: 0x92400e, scarfHex: 0xfde047, accentHex: 0x22d3ee, cssColor: '#d97706' },
      { id: 'shadow', label: 'Amethyst', bodyHex: 0x2e1065, scarfHex: 0xf59e0b, accentHex: 0xc084fc, cssColor: '#6d28d9' },
    ],
  },
  {
    id: 'frost_kitty',
    name: 'Crimson Hood Kitty',
    glbModel: 'HoodKitty.3d',
    tagline: 'Plush white winter kitten wrapped in a royal crimson & gold-trimmed mantle.',
    abilities: ['Cozy Victory Cheer', 'Playful pounce emote'],
    animations: ['Idle', 'Jump', 'Dance', 'Love'],
    variants: [
      { id: 'default', label: 'Crimson Cloak', bodyHex: 0xf8fafc, scarfHex: 0xb91c1c, accentHex: 0xfacc15, cssColor: '#dc2626' },
      { id: 'ice', label: 'Frost Cloak', bodyHex: 0xf0f9ff, scarfHex: 0x0284c7, accentHex: 0x7dd3fc, cssColor: '#38bdf8' },
      { id: 'shadow', label: 'Velvet Violet', bodyHex: 0xf8fafc, scarfHex: 0x6d28d9, accentHex: 0xf472b6, cssColor: '#7c3aed' },
    ],
  },
  {
    id: 'mini_dino',
    name: 'Rexy Mini Kaiju',
    glbModel: 'MiniDino.3d',
    tagline: 'Chibi upright olive-emerald dino buddy with ribbed cream belly & dorsal spines.',
    abilities: ['Mini Roar Victory Emote', 'Squad morale boost'],
    animations: ['Idle', 'Run', 'Jump', 'Dance'],
    variants: [
      { id: 'default', label: 'Jade Rex', bodyHex: 0x4d7c3f, scarfHex: 0xe7dec8, accentHex: 0x84cc16, cssColor: '#4d7c3f' },
      { id: 'amber', label: 'Magma Rex', bodyHex: 0x991b1b, scarfHex: 0xfde68a, accentHex: 0xf97316, cssColor: '#dc2626' },
      { id: 'ice', label: 'Glacier Rex', bodyHex: 0x0369a1, scarfHex: 0xe0f2fe, accentHex: 0x67e8f9, cssColor: '#0284c7' },
    ],
  },
  {
    id: 'astro_bot',
    name: 'Aero Astro-Bot',
    glbModel: 'AstroBot.3d',
    tagline: 'Hovering red-and-white orb astronaut companion with glossy visor & glowing cyan eyes.',
    abilities: ['Hovering Jetpack Trail', 'Wave & Scan Emote'],
    animations: ['Idle', 'Fly', 'Jump', 'Dance'],
    variants: [
      { id: 'default', label: 'Crimson Aero', bodyHex: 0xf8fafc, scarfHex: 0xdc2626, accentHex: 0x38bdf8, cssColor: '#ef4444' },
      { id: 'gold', label: 'Solar Prime', bodyHex: 0xfef3c7, scarfHex: 0xd97706, accentHex: 0x22d3ee, cssColor: '#f59e0b' },
      { id: 'shadow', label: 'Stealth Nova', bodyHex: 0x1e293b, scarfHex: 0x7c3aed, accentHex: 0xa855f7, cssColor: '#6d28d9' },
    ],
  },
  {
    id: 'snow_leopard',
    name: 'Snow Leopard Cub',
    glbModel: 'SnowLeopardCub.3d',
    tagline: 'Sculpted 3D Himalayan cub companion with rosette fur coat, blinking eyes & agile pounce.',
    abilities: ['Spot nearby enemy footprints', 'Cheer emote on victory'],
    animations: ['Idle', 'Run', 'Jump', 'Dance'],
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
    glbModel: 'Parrot.glb',
    tagline: 'Vibrant flying macaw (Parrot.glb) with dynamic wing-beat animations.',
    abilities: ['Aerial Danger Alert chirp', 'Shoulder & lobby flight'],
    animations: ['Idle', 'Fly', 'Dance', 'Love'],
    variants: [
      { id: 'default', label: 'Crimson', bodyHex: 0xef4444, scarfHex: 0x1d4ed8, accentHex: 0xfacc15, cssColor: '#ef4444' },
      { id: 'snow', label: 'Snow', bodyHex: 0xe0f2fe, scarfHex: 0x0284c7, accentHex: 0x38bdf8, cssColor: '#bae6fd' },
      { id: 'gold', label: 'Gold', bodyHex: 0xf59e0b, scarfHex: 0xd97706, accentHex: 0xfef08a, cssColor: '#fbbf24' },
      { id: 'shadow', label: 'Shadow', bodyHex: 0x18181b, scarfHex: 0x7c3aed, accentHex: 0xc084fc, cssColor: '#6d28d9' },
      { id: 'tropical', label: 'Tropical', bodyHex: 0x22c55e, scarfHex: 0x0284c7, accentHex: 0xfacc15, cssColor: '#22c55e' },
    ],
  },
  {
    id: 'flamingo',
    name: 'Spiti Rose Flamingo',
    glbModel: 'Flamingo.glb',
    tagline: 'Graceful high-altitude pink wingman (Flamingo.glb) hovering beside you.',
    abilities: ['Zone Shift wind radar', 'Royal Dance soar'],
    animations: ['Idle', 'Fly', 'Dance', 'Love'],
    variants: [
      { id: 'default', label: 'Rose Pink', bodyHex: 0xf472b6, scarfHex: 0xbe185d, accentHex: 0xfef08a, cssColor: '#f472b6' },
      { id: 'snow', label: 'Alabaster', bodyHex: 0xf8fafc, scarfHex: 0x38bdf8, accentHex: 0x0284c7, cssColor: '#e2e8f0' },
      { id: 'gold', label: 'Solar Gold', bodyHex: 0xfbbf24, scarfHex: 0xb45309, accentHex: 0xfef08a, cssColor: '#fbbf24' },
      { id: 'shadow', label: 'Neon Violet', bodyHex: 0xa855f7, scarfHex: 0x312e81, accentHex: 0x22d3ee, cssColor: '#a855f7' },
    ],
  },
  {
    id: 'stork',
    name: 'Kangra Sky Stork',
    glbModel: 'Stork.glb',
    tagline: 'Long-wing ridge glider (Stork.glb) scanning valleys from above.',
    abilities: ['Airdrop beacon ping', 'Glider Dive celebration'],
    animations: ['Idle', 'Fly', 'Dance', 'Love'],
    variants: [
      { id: 'default', label: 'Alpine White', bodyHex: 0xf8fafc, scarfHex: 0x1e293b, accentHex: 0xf97316, cssColor: '#f8fafc' },
      { id: 'ice', label: 'Glacier Blue', bodyHex: 0xbae6fd, scarfHex: 0x0369a1, accentHex: 0x22d3ee, cssColor: '#38bdf8' },
      { id: 'amber', label: 'Sunburst', bodyHex: 0xfde68a, scarfHex: 0x991b1b, accentHex: 0xf59e0b, cssColor: '#f59e0b' },
      { id: 'shadow', label: 'Night Raven', bodyHex: 0x27272a, scarfHex: 0x991b1b, accentHex: 0xf43f5e, cssColor: '#3f3f46' },
    ],
  },
  {
    id: 'cyber_mech',
    name: 'Mini Cyber Mech',
    glbModel: 'RobotExpressive.glb',
    tagline: 'Expressive 3D tactical bot (RobotExpressive.glb) with Wave & Dance emotes.',
    abilities: ['Tactical Wave & Dance sync', 'Holo-Scanner visor'],
    animations: ['Idle', 'Run', 'Jump', 'Dance'],
    variants: [
      { id: 'default', label: 'Titan Amber', bodyHex: 0xf59e0b, scarfHex: 0x1e293b, accentHex: 0x38bdf8, cssColor: '#f59e0b' },
      { id: 'ice', label: 'Glacier Bot', bodyHex: 0x38bdf8, scarfHex: 0x0f172a, accentHex: 0xe0f2fe, cssColor: '#38bdf8' },
      { id: 'shadow', label: 'Phantom Bot', bodyHex: 0x18181b, scarfHex: 0x7c3aed, accentHex: 0xf43f5e, cssColor: '#6d28d9' },
      { id: 'gold', label: 'Pharaoh Bot', bodyHex: 0xfacc15, scarfHex: 0x78350f, accentHex: 0xfef08a, cssColor: '#eab308' },
    ],
  },
  {
    id: 'himalayan_pony',
    name: 'Spiti Mini Steed',
    glbModel: 'Horse.glb',
    tagline: 'Galloping 3D miniature Spiti stallion (Horse.glb) loyal to your side.',
    abilities: ['Mountain gallop beside hero', 'Victory rear & cheer'],
    animations: ['Idle', 'Run', 'Jump', 'Sleep'],
    variants: [
      { id: 'default', label: 'Chestnut', bodyHex: 0x92400e, scarfHex: 0xdc2626, accentHex: 0xfbbf24, cssColor: '#b45309' },
      { id: 'snow', label: 'White Stallion', bodyHex: 0xf1f5f9, scarfHex: 0x0284c7, accentHex: 0x38bdf8, cssColor: '#e2e8f0' },
      { id: 'shadow', label: 'Black Mustang', bodyHex: 0x18181b, scarfHex: 0x991b1b, accentHex: 0xf59e0b, cssColor: '#27272a' },
      { id: 'gold', label: 'Royal Golden', bodyHex: 0xd97706, scarfHex: 0x78350f, accentHex: 0xfef08a, cssColor: '#f59e0b' },
    ],
  },
];

export type CharacterGenderCategory = 'boy' | 'girl' | 'man' | 'woman';

export type OutfitStyle =
  | 'valkyrie'
  | 'neon_idol'
  | 'classic_tie'
  | 'biker_fur'
  | 'biker_open'
  | 'biker_crop'
  | 'suit_tie'
  | 'crop_top'
  | 'crop_hoodie'
  | 'crop_harness'
  | 'denim_crop'
  | 'pahadi_gown'
  | 'hoodie'
  | 'jersey'
  | 'sleeveless_vest'
  | 'ranger_harness'
  | 'tactical_jacket'
  | 'cyber_suit';

export type HairStyle =
  | 'short_quiff'
  | 'ponytail'
  | 'long_straight'
  | 'wavy_bob'
  | 'flame_long';

export type HatStyle = 'none' | 'cap' | 'boonie' | 'pahadi_crown' | 'halo_crown' | 'spetsnaz';

export type CreatureId =
  | 'woman_solar_valkyrie'
  | 'woman_neon_idol'
  | 'survivor_classic'
  | 'commando'
  | 'yeti'
  | 'kullu_shera'
  | 'cyber_pahadi'
  | 'alpine_wolf'
  | 'man_white_tactical'
  | 'woman_yellow_moto'
  | 'woman_pahadi_royal'
  | 'boy_blue_hoodie'
  | 'boy_white_cap'
  | 'boy_gold_biker'
  | 'boy_jersey_pro'
  | 'boy_bandana'
  | 'girl_sporty_blue'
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
  secondaryHairHex?: number;
  innerTeeHex?: number;
  pantsAccentHex?: number;
  shoeHex?: number;
  eyeHex?: number;
  gloveHex?: number;
  outfitStyle?: OutfitStyle;
  hairStyle?: HairStyle;
  hatStyle?: HatStyle;
  hasShades?: boolean;
  hasCap?: boolean;
  hasBeard?: boolean;
  hasHalfMask?: boolean;
  hasScarf?: boolean;
  hasFurCollar?: boolean;
  hasTie?: boolean;
  midriffExposed?: boolean;
  shortSleeves?: boolean;
  sleeveless?: boolean;
  fingerlessGloves?: boolean;
  hasGoldChain?: boolean;
  headbandHex?: number;
  isFemale?: boolean;
  isDress?: boolean;
  cssAccent: string;
}

export const CREATURE_CATALOG: CreatureSpec[] = [
  // ICONIC MYTHIC & CLASSIC BATTLEGROUND LEGENDS (Images 1–3)
  {
    id: 'woman_solar_valkyrie',
    name: 'Solar Valkyrie',
    gender: 'woman',
    styleTag: 'Mythic Sun Goddess',
    tagline: 'Golden sun halo crown, fiery gradient locks, black-gold winged split gown & Glacier aura.',
    primaryHex: 0x18181b,
    secondaryHex: 0x0f172a,
    accentHex: 0xd97706,
    skinToneHex: 0xf4d5c6,
    hairHex: 0xef4444,
    secondaryHairHex: 0xfacc15,
    pantsAccentHex: 0x2563eb,
    eyeHex: 0x38bdf8,
    gloveHex: 0xd4af37,
    outfitStyle: 'valkyrie',
    hairStyle: 'flame_long',
    hatStyle: 'halo_crown',
    isFemale: true,
    isDress: true,
    cssAccent: '#f59e0b',
  },
  {
    id: 'woman_neon_idol',
    name: 'Arcane Neon Idol',
    gender: 'woman',
    styleTag: 'Cyber Pop Ruffle',
    tagline: 'Lavender-cyan wavy bob, neon pink-blue frilled capelet jacket, leather shorts & ruffled high-low skirt.',
    primaryHex: 0xdb2777,
    secondaryHex: 0x111827,
    accentHex: 0x22d3ee,
    skinToneHex: 0xf0cbb8,
    hairHex: 0xa855f7,
    secondaryHairHex: 0x22d3ee,
    eyeHex: 0x0284c7,
    gloveHex: 0x2563eb,
    outfitStyle: 'neon_idol',
    hairStyle: 'wavy_bob',
    hatStyle: 'none',
    isFemale: true,
    isDress: true,
    cssAccent: '#ec4899',
  },
  {
    id: 'survivor_classic',
    name: 'Classic Lone Survivor',
    gender: 'man',
    styleTag: 'Lv.3 Spetsnaz Classic',
    tagline: 'Weathered Lv.3 Spetsnaz slit-visor helmet, rolled white shirt, loose black tie, denim & dual gun belts.',
    primaryHex: 0xe5e7eb,
    secondaryHex: 0x1e293b,
    accentHex: 0x78350f,
    skinToneHex: 0xd29770,
    hairHex: 0x171717,
    pantsAccentHex: 0x451a03,
    gloveHex: 0x27272a,
    outfitStyle: 'classic_tie',
    hairStyle: 'short_quiff',
    hatStyle: 'spetsnaz',
    hasTie: true,
    shortSleeves: true,
    fingerlessGloves: true,
    cssAccent: '#94a3b8',
  },

  // HIMACHAL ROYALE HERO LINEUP & MEN & WOMEN (Image 4)
  {
    id: 'man_red_fury',
    name: 'Shimla Red Fury',
    gender: 'man',
    styleTag: 'Fur-Collar Biker',
    tagline: 'Fur-collar red & black racing jacket over crisp white tee, shades, gold chain & red cargo pockets.',
    primaryHex: 0x18181b,
    secondaryHex: 0x1e293b,
    accentHex: 0xdc2626,
    skinToneHex: 0xdeaa86,
    hairHex: 0x111827,
    innerTeeHex: 0xf8fafc,
    pantsAccentHex: 0xdc2626,
    shoeHex: 0xdc2626,
    outfitStyle: 'biker_fur',
    hairStyle: 'short_quiff',
    hasShades: true,
    hasBeard: true,
    hasFurCollar: true,
    hasGoldChain: true,
    fingerlessGloves: true,
    cssAccent: '#ef4444',
  },
  {
    id: 'woman_crimson_tactical',
    name: 'Kullu Crimson Striker',
    gender: 'woman',
    styleTag: 'Red Crop Striker',
    tagline: 'Crimson-black sleeveless crop top, sunglasses, red cargo straps & red-white combat kicks.',
    primaryHex: 0x991b1b,
    secondaryHex: 0x18181b,
    accentHex: 0xef4444,
    skinToneHex: 0xecbfa0,
    hairHex: 0x171717,
    pantsAccentHex: 0xef4444,
    shoeHex: 0xdc2626,
    outfitStyle: 'crop_top',
    hairStyle: 'ponytail',
    hasShades: true,
    midriffExposed: true,
    sleeveless: true,
    fingerlessGloves: true,
    isFemale: true,
    cssAccent: '#f43f5e',
  },
  {
    id: 'man_charcoal_suit',
    name: 'Mall Road Agent',
    gender: 'man',
    styleTag: '3-Piece Suit',
    tagline: 'Tailored charcoal three-piece suit, white dress shirt, silk necktie, leather gloves & shades.',
    primaryHex: 0x27272a,
    secondaryHex: 0x18181b,
    accentHex: 0xf8fafc,
    skinToneHex: 0xdca580,
    hairHex: 0x111827,
    innerTeeHex: 0xf8fafc,
    shoeHex: 0x09090b,
    outfitStyle: 'suit_tie',
    hairStyle: 'short_quiff',
    hasShades: true,
    hasBeard: true,
    hasTie: true,
    cssAccent: '#94a3b8',
  },
  {
    id: 'woman_pahadi_royal',
    name: 'Mandi Royal Pahadi',
    gender: 'woman',
    styleTag: 'Maroon Pahadi Gown',
    tagline: 'Maroon-gold traditional Himachali pleated gown, ornate silver necklace, kamarbandh belt & crown topi.',
    primaryHex: 0x881337,
    secondaryHex: 0x4c0519,
    accentHex: 0xf59e0b,
    skinToneHex: 0xedc4a6,
    hairHex: 0x18181b,
    gloveHex: 0xedc4a6,
    outfitStyle: 'pahadi_gown',
    hairStyle: 'long_straight',
    hatStyle: 'pahadi_crown',
    hasCap: true,
    isFemale: true,
    isDress: true,
    cssAccent: '#be123c',
  },
  {
    id: 'commando',
    name: 'Himachal Commando',
    gender: 'man',
    styleTag: 'Tactical Vanguard',
    tagline: 'Close-cropped buzz cut, matte charcoal molded combat armor, rolled sleeves & dark tactical cargo pants.',
    primaryHex: 0x2b3238,
    secondaryHex: 0x1b2025,
    accentHex: 0x4b5563,
    skinToneHex: 0xd69b74,
    hairHex: 0x1c1917,
    pantsAccentHex: 0x374151,
    gloveHex: 0x18181b,
    outfitStyle: 'tactical_jacket',
    hairStyle: 'short_quiff',
    hasCap: false,
    hasBeard: true,
    hasScarf: false,
    shortSleeves: true,
    cssAccent: '#64748b',
  },
  {
    id: 'woman_ranger',
    name: 'Solan Alpine Ranger',
    gender: 'woman',
    styleTag: 'Field Scout Crop',
    tagline: 'Olive tactical cap, dark sunglasses, olive crop top with cross-chest harness & thigh holster.',
    primaryHex: 0x4d7c0f,
    secondaryHex: 0x365314,
    accentHex: 0x78350f,
    skinToneHex: 0xeab896,
    hairHex: 0x292524,
    outfitStyle: 'crop_harness',
    hairStyle: 'ponytail',
    hatStyle: 'cap',
    hasShades: true,
    hasCap: true,
    midriffExposed: true,
    sleeveless: true,
    isFemale: true,
    cssAccent: '#84cc16',
  },
  {
    id: 'yeti',
    name: 'Spiti Cyber Hoodie',
    gender: 'man',
    styleTag: 'Electric Blue Trim',
    tagline: 'Black cyber hoodie jacket with neon cobalt-blue trim, blue cargo straps & blue-white sneakers.',
    primaryHex: 0x18181b,
    secondaryHex: 0x0f172a,
    accentHex: 0x2563eb,
    skinToneHex: 0xdba481,
    hairHex: 0x111827,
    pantsAccentHex: 0x38bdf8,
    shoeHex: 0x2563eb,
    outfitStyle: 'tactical_jacket',
    hairStyle: 'short_quiff',
    hasBeard: true,
    cssAccent: '#2563eb',
  },
  {
    id: 'man_white_tactical',
    name: 'Rohtang Recon Mask',
    gender: 'man',
    styleTag: 'Half-Mask White',
    tagline: 'Silver hair, tactical sunglasses, black respirator half-mask & white-cyan cyber jacket.',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x1e293b,
    accentHex: 0x0284c7,
    skinToneHex: 0xdfb08e,
    hairHex: 0xcbd5e1,
    innerTeeHex: 0x0f172a,
    outfitStyle: 'tactical_jacket',
    hairStyle: 'short_quiff',
    hasShades: true,
    hasHalfMask: true,
    cssAccent: '#38bdf8',
  },
  {
    id: 'alpine_wolf',
    name: 'Kangra Yellow Biker',
    gender: 'man',
    styleTag: 'Saffron Moto Jacket',
    tagline: 'Bright saffron-yellow moto jacket open over black tee, sunglasses & tactical cargos.',
    primaryHex: 0xeab308,
    secondaryHex: 0x27272a,
    accentHex: 0xfacc15,
    skinToneHex: 0xd9a17d,
    hairHex: 0x18181b,
    innerTeeHex: 0x18181b,
    outfitStyle: 'biker_open',
    hairStyle: 'short_quiff',
    hasShades: true,
    hasBeard: true,
    cssAccent: '#eab308',
  },
  {
    id: 'woman_yellow_moto',
    name: 'Bilaspur Yellow Moto',
    gender: 'woman',
    styleTag: 'Cropped Yellow Moto',
    tagline: 'Cropped yellow racing jacket over black crop top, sunglasses & olive tactical pants.',
    primaryHex: 0xeab308,
    secondaryHex: 0x365314,
    accentHex: 0xfde047,
    skinToneHex: 0xebc1a3,
    hairHex: 0x1c1917,
    innerTeeHex: 0x111827,
    outfitStyle: 'biker_crop',
    hairStyle: 'long_straight',
    hasShades: true,
    midriffExposed: true,
    isFemale: true,
    cssAccent: '#facc15',
  },
  {
    id: 'cyber_pahadi',
    name: 'Cyber Nova Suit',
    gender: 'woman',
    styleTag: 'Cyan Bob & Mask',
    tagline: 'Sleek silver-white & royal-blue sci-fi bodysuit with electric-cyan bob hair & cyber half-mask.',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x1d4ed8,
    accentHex: 0x38bdf8,
    skinToneHex: 0xf0c9ae,
    hairHex: 0x2563eb,
    secondaryHairHex: 0x38bdf8,
    eyeHex: 0x38bdf8,
    outfitStyle: 'cyber_suit',
    hairStyle: 'wavy_bob',
    hasHalfMask: true,
    isFemale: true,
    cssAccent: '#38bdf8',
  },
  {
    id: 'kullu_shera',
    name: 'Kullu Shera',
    gender: 'man',
    styleTag: 'Royal Heritage',
    tagline: 'Warrior wearing traditional Kullu patti weave topi & crimson mountain coat.',
    primaryHex: 0x991b1b,
    secondaryHex: 0x1e293b,
    accentHex: 0xdc2626,
    skinToneHex: 0xd69b75,
    hairHex: 0x18181b,
    outfitStyle: 'tactical_jacket',
    hairStyle: 'short_quiff',
    hatStyle: 'pahadi_crown',
    hasCap: true,
    hasBeard: true,
    cssAccent: '#dc2626',
  },

  // BOYS (Showcase Row — all 5)
  {
    id: 'boy_blue_hoodie',
    name: 'Blue Street Boy',
    gender: 'boy',
    styleTag: 'Cobalt Hoodie',
    tagline: 'Cobalt-blue athletic hoodie, dark tech cargos & white-blue sneakers.',
    primaryHex: 0x1d4ed8,
    secondaryHex: 0x1e293b,
    accentHex: 0x38bdf8,
    skinToneHex: 0xe2ae8b,
    hairHex: 0x1e1b18,
    outfitStyle: 'hoodie',
    hairStyle: 'short_quiff',
    cssAccent: '#3b82f6',
  },
  {
    id: 'boy_white_cap',
    name: 'Solan Cap Boy',
    gender: 'boy',
    styleTag: 'White Hoodie & Cap',
    tagline: 'Baseball cap, crisp white pullover hoodie with front pocket & charcoal pants.',
    primaryHex: 0xf1f5f9,
    secondaryHex: 0x334155,
    accentHex: 0xf59e0b,
    skinToneHex: 0xdeb08c,
    hairHex: 0x292524,
    outfitStyle: 'hoodie',
    hairStyle: 'short_quiff',
    hatStyle: 'cap',
    hasCap: true,
    cssAccent: '#e2e8f0',
  },
  {
    id: 'boy_gold_biker',
    name: 'Manali Gold Biker',
    gender: 'boy',
    styleTag: 'Gold-Trim Biker',
    tagline: 'Open black leather biker jacket with yellow-gold collar & trim over dark tee + shades.',
    primaryHex: 0x18181b,
    secondaryHex: 0x27272a,
    accentHex: 0xfacc15,
    skinToneHex: 0xdca47e,
    hairHex: 0x111827,
    innerTeeHex: 0x1f2937,
    outfitStyle: 'biker_open',
    hairStyle: 'short_quiff',
    hasShades: true,
    cssAccent: '#eab308',
  },
  {
    id: 'boy_jersey_pro',
    name: 'Dharamshala Pro',
    gender: 'boy',
    styleTag: 'Esports Jersey',
    tagline: 'Clean white & royal-blue short-sleeve tournament jersey with athletic crest.',
    primaryHex: 0xf8fafc,
    secondaryHex: 0x1e3a8a,
    accentHex: 0x2563eb,
    skinToneHex: 0xdca682,
    hairHex: 0x171717,
    outfitStyle: 'jersey',
    hairStyle: 'short_quiff',
    shortSleeves: true,
    cssAccent: '#60a5fa',
  },
  {
    id: 'boy_bandana',
    name: 'Kangra Bandana Boy',
    gender: 'boy',
    styleTag: 'Sleeveless & Headband',
    tagline: 'Crimson forehead headband, sleeveless dark grey tactical vest & bare muscular arms.',
    primaryHex: 0x3f3f46,
    secondaryHex: 0x27272a,
    accentHex: 0xdc2626,
    skinToneHex: 0xd3956e,
    hairHex: 0x111827,
    outfitStyle: 'sleeveless_vest',
    hairStyle: 'short_quiff',
    sleeveless: true,
    hasBeard: true,
    headbandHex: 0xdc2626,
    cssAccent: '#dc2626',
  },

  // GIRLS (Showcase Row — all 5 + Purple Striker)
  {
    id: 'girl_sporty_blue',
    name: 'Spiti Sporty Girl',
    gender: 'girl',
    styleTag: 'Blue Sporty Crop',
    tagline: 'Cobalt-blue & white athletic halter crop top with purple-trim dark cargo pants.',
    primaryHex: 0x1d4ed8,
    secondaryHex: 0x18181b,
    accentHex: 0xa855f7,
    skinToneHex: 0xebc0a2,
    hairHex: 0x1c1917,
    pantsAccentHex: 0x7c3aed,
    outfitStyle: 'crop_top',
    hairStyle: 'ponytail',
    midriffExposed: true,
    sleeveless: true,
    isFemale: true,
    cssAccent: '#3b82f6',
  },
  {
    id: 'girl_purple_tactical',
    name: 'Spiti Violet Girl',
    gender: 'girl',
    styleTag: 'Violet Crop Striker',
    tagline: 'Black sleeveless halter crop top with violet crest, purple thigh straps & purple sneakers.',
    primaryHex: 0x18181b,
    secondaryHex: 0x1e1b2e,
    accentHex: 0x9333ea,
    skinToneHex: 0xebc0a2,
    hairHex: 0x1c1917,
    pantsAccentHex: 0xa855f7,
    shoeHex: 0x7c3aed,
    outfitStyle: 'crop_top',
    hairStyle: 'ponytail',
    midriffExposed: true,
    sleeveless: true,
    fingerlessGloves: true,
    isFemale: true,
    cssAccent: '#a855f7',
  },
  {
    id: 'girl_pink_hoodie',
    name: 'Chamba Pink Girl',
    gender: 'girl',
    styleTag: 'Cropped Pink Hoodie',
    tagline: 'Vibrant magenta cropped zip hoodie showing midriff with black belt & tactical pants.',
    primaryHex: 0xdb2777,
    secondaryHex: 0x18181b,
    accentHex: 0xf472b6,
    skinToneHex: 0xedc3a5,
    hairHex: 0x1c1917,
    outfitStyle: 'crop_hoodie',
    hairStyle: 'long_straight',
    midriffExposed: true,
    isFemale: true,
    cssAccent: '#ec4899',
  },
  {
    id: 'girl_cap_neon',
    name: 'Kullu Neon Cap Girl',
    gender: 'girl',
    styleTag: 'Violet Cap Crop',
    tagline: 'Violet-trim cap, black & neon-purple crop jacket with midriff & purple utility straps.',
    primaryHex: 0x18181b,
    secondaryHex: 0x3b0764,
    accentHex: 0xc084fc,
    skinToneHex: 0xe7b795,
    hairHex: 0x18181b,
    pantsAccentHex: 0xa855f7,
    outfitStyle: 'crop_top',
    hairStyle: 'long_straight',
    hatStyle: 'cap',
    hasCap: true,
    midriffExposed: true,
    isFemale: true,
    cssAccent: '#c084fc',
  },
  {
    id: 'girl_pahadi_traditional',
    name: 'Kinnaur Pahadi Queen',
    gender: 'girl',
    styleTag: 'White-Red Pahadi',
    tagline: 'Crisp white & crimson-red embroidered Himachali gown with gold cuffs and red sash.',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xdc2626,
    accentHex: 0xf59e0b,
    skinToneHex: 0xeac0a1,
    hairHex: 0x18181b,
    gloveHex: 0xeac0a1,
    outfitStyle: 'pahadi_gown',
    hairStyle: 'long_straight',
    hatStyle: 'none',
    isFemale: true,
    isDress: true,
    cssAccent: '#f43f5e',
  },
  {
    id: 'girl_denim',
    name: 'Una Denim Girl',
    gender: 'girl',
    styleTag: 'Denim Jacket Crop',
    tagline: 'Open blue cropped denim jacket over vibrant pink crop top, rolled cuffs & dark pants.',
    primaryHex: 0x2563eb,
    secondaryHex: 0x1e293b,
    accentHex: 0xf472b6,
    skinToneHex: 0xebc1a3,
    hairHex: 0x292524,
    innerTeeHex: 0xec4899,
    outfitStyle: 'denim_crop',
    hairStyle: 'long_straight',
    midriffExposed: true,
    shortSleeves: true,
    isFemale: true,
    cssAccent: '#38bdf8',
  },
];

export type AmmoCaliber =
  | '7.62mm'
  | '5.56mm'
  | '.45 ACP'
  | '12 Gauge'
  | '.300 Mag'
  | '.50 BMG'
  | '.50 AE'
  | '5.7mm'
  | '9mm'
  | 'Bolt/Arrow'
  | 'Flare'
  | 'Melee';

export type WeaponFireMode = 'auto' | 'burst' | 'single' | 'bolt' | 'pump';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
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
  fireMode?: WeaponFireMode;
  airdropOnly?: boolean;
  suppressedByDefault?: boolean;
  specialTag?: string;
}

export const WEAPON_CATEGORY_TABS: Array<{ id: WeaponCategory; label: string; shortLabel: string }> = [
  { id: 'AR', label: 'Assault Rifles', shortLabel: 'AR' },
  { id: 'SMG', label: 'Submachine Guns', shortLabel: 'SMG' },
  { id: 'SR', label: 'Sniper Rifles', shortLabel: 'SR' },
  { id: 'DMR', label: 'Marksman Rifles', shortLabel: 'DMR' },
  { id: 'SG', label: 'Shotguns', shortLabel: 'SG' },
  { id: 'LMG', label: 'Light Machine Guns', shortLabel: 'LMG' },
  { id: 'Pistol', label: 'Pistols', shortLabel: 'Pistol' },
  { id: 'Special', label: 'Special Weapons', shortLabel: 'Special' },
  { id: 'Melee', label: 'Melee Weapons', shortLabel: 'Melee' },
];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  // 1. ASSAULT RIFLES (13) — Authentic BGMI/PUBG Base Damage on 100 HP
  m416lite: { id: 'm416lite', name: 'M416', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 1, damage: 41, fireRateMs: 88, magSize: 30, reloadMs: 1350, range: 170, spread: 0.011, scopeZoom: 34, color: '#334155', fireMode: 'auto' },
  m16a4: { id: 'm16a4', name: 'M16A4', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 2, damage: 43, fireRateMs: 95, magSize: 30, reloadMs: 1400, range: 185, spread: 0.010, scopeZoom: 32, color: '#1e293b', fireMode: 'burst' },
  scarl: { id: 'scarl', name: 'SCAR-L', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 3, damage: 41, fireRateMs: 96, magSize: 30, reloadMs: 1380, range: 170, spread: 0.011, scopeZoom: 34, color: '#ca8a04', fireMode: 'auto' },
  akm47: { id: 'akm47', name: 'AKM', category: 'AR', slotKind: 'primary', caliber: '7.62mm', slot: 4, damage: 47, fireRateMs: 112, magSize: 30, reloadMs: 1600, range: 160, spread: 0.019, scopeZoom: 36, color: '#b45309', fireMode: 'auto' },
  groza: { id: 'groza', name: 'Groza', category: 'AR', slotKind: 'primary', caliber: '7.62mm', slot: 5, damage: 47, fireRateMs: 82, magSize: 30, reloadMs: 1550, range: 155, spread: 0.017, scopeZoom: 36, color: '#3f3f46', fireMode: 'auto', airdropOnly: true },
  aug: { id: 'aug', name: 'AUG', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 6, damage: 42, fireRateMs: 84, magSize: 30, reloadMs: 1450, range: 175, spread: 0.010, scopeZoom: 33, color: '#365314', fireMode: 'auto' },
  qbz: { id: 'qbz', name: 'QBZ', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 7, damage: 41, fireRateMs: 92, magSize: 30, reloadMs: 1480, range: 170, spread: 0.012, scopeZoom: 34, color: '#475569', fireMode: 'auto' },
  beryl_m762: { id: 'beryl_m762', name: 'Beryl M762', category: 'AR', slotKind: 'primary', caliber: '7.62mm', slot: 8, damage: 46, fireRateMs: 88, magSize: 30, reloadMs: 1620, range: 160, spread: 0.021, scopeZoom: 35, color: '#27272a', fireMode: 'auto' },
  mk47: { id: 'mk47', name: 'Mk47 Mutant', category: 'AR', slotKind: 'primary', caliber: '7.62mm', slot: 9, damage: 49, fireRateMs: 118, magSize: 20, reloadMs: 1550, range: 180, spread: 0.013, scopeZoom: 32, color: '#713f12', fireMode: 'burst' },
  g36c: { id: 'g36c', name: 'G36C', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 10, damage: 41, fireRateMs: 90, magSize: 30, reloadMs: 1380, range: 168, spread: 0.011, scopeZoom: 34, color: '#475569', fireMode: 'auto' },
  famas: { id: 'famas', name: 'FAMAS', category: 'AR', slotKind: 'primary', caliber: '5.56mm', slot: 11, damage: 39, fireRateMs: 74, magSize: 25, reloadMs: 1500, range: 160, spread: 0.015, scopeZoom: 36, color: '#1e293b', fireMode: 'auto', airdropOnly: true },
  ace32: { id: 'ace32', name: 'ACE32', category: 'AR', slotKind: 'primary', caliber: '7.62mm', slot: 12, damage: 45, fireRateMs: 94, magSize: 30, reloadMs: 1500, range: 165, spread: 0.016, scopeZoom: 35, color: '#52525b', fireMode: 'auto' },
  honey_badger: { id: 'honey_badger', name: 'Honey Badger', category: 'AR', slotKind: 'primary', caliber: '7.62mm', slot: 13, damage: 43, fireRateMs: 86, magSize: 30, reloadMs: 1420, range: 150, spread: 0.014, scopeZoom: 36, color: '#a16207', fireMode: 'auto', suppressedByDefault: true },

  // 2. SUBMACHINE GUNS (8)
  uzi: { id: 'uzi', name: 'UZI (Micro UZI)', category: 'SMG', slotKind: 'primary', caliber: '9mm', slot: 14, damage: 26, fireRateMs: 50, magSize: 25, reloadMs: 1050, range: 90, spread: 0.026, scopeZoom: 44, color: '#334155', fireMode: 'auto' },
  ump45: { id: 'ump45', name: 'UMP45', category: 'SMG', slotKind: 'primary', caliber: '.45 ACP', slot: 15, damage: 41, fireRateMs: 76, magSize: 35, reloadMs: 1200, range: 118, spread: 0.020, scopeZoom: 42, color: '#475569', fireMode: 'auto' },
  vector: { id: 'vector', name: 'Vector', category: 'SMG', slotKind: 'primary', caliber: '9mm', slot: 16, damage: 31, fireRateMs: 54, magSize: 19, reloadMs: 1120, range: 102, spread: 0.018, scopeZoom: 42, color: '#1e293b', fireMode: 'auto' },
  thompson: { id: 'thompson', name: 'Thompson / Tommy Gun', category: 'SMG', slotKind: 'primary', caliber: '.45 ACP', slot: 17, damage: 40, fireRateMs: 84, magSize: 30, reloadMs: 1400, range: 110, spread: 0.024, scopeZoom: 43, color: '#78350f', fireMode: 'auto' },
  pp19_bizon: { id: 'pp19_bizon', name: 'PP-19 Bizon', category: 'SMG', slotKind: 'primary', caliber: '9mm', slot: 18, damage: 35, fireRateMs: 82, magSize: 53, reloadMs: 1350, range: 112, spread: 0.021, scopeZoom: 42, color: '#3f3f46', fireMode: 'auto' },
  mp5k: { id: 'mp5k', name: 'MP5K', category: 'SMG', slotKind: 'primary', caliber: '9mm', slot: 19, damage: 33, fireRateMs: 68, magSize: 30, reloadMs: 1180, range: 110, spread: 0.019, scopeZoom: 42, color: '#18181b', fireMode: 'auto' },
  p90: { id: 'p90', name: 'P90', category: 'SMG', slotKind: 'primary', caliber: '5.7mm', slot: 20, damage: 35, fireRateMs: 58, magSize: 50, reloadMs: 1450, range: 130, spread: 0.015, scopeZoom: 38, color: '#0f172a', fireMode: 'auto', airdropOnly: true, suppressedByDefault: true },
  js9: { id: 'js9', name: 'JS9', category: 'SMG', slotKind: 'primary', caliber: '9mm', slot: 21, damage: 34, fireRateMs: 64, magSize: 30, reloadMs: 1200, range: 115, spread: 0.017, scopeZoom: 40, color: '#0e7490', fireMode: 'auto' },

  // 3. SNIPER RIFLES (7)
  kar98k: { id: 'kar98k', name: 'Kar98K', category: 'SR', slotKind: 'primary', caliber: '7.62mm', slot: 22, damage: 79, fireRateMs: 920, magSize: 5, reloadMs: 2000, range: 280, spread: 0.002, scopeZoom: 18, color: '#78350f', fireMode: 'bolt' },
  m24: { id: 'm24', name: 'M24', category: 'SR', slotKind: 'primary', caliber: '7.62mm', slot: 23, damage: 79, fireRateMs: 880, magSize: 5, reloadMs: 1850, range: 295, spread: 0.0015, scopeZoom: 16, color: '#334155', fireMode: 'bolt' },
  awm: { id: 'awm', name: 'AWM', category: 'SR', slotKind: 'primary', caliber: '.300 Mag', slot: 24, damage: 105, fireRateMs: 1120, magSize: 5, reloadMs: 2150, range: 330, spread: 0.001, scopeZoom: 14, color: '#166534', fireMode: 'bolt', airdropOnly: true },
  win94: { id: 'win94', name: 'Win94', category: 'SR', slotKind: 'primary', caliber: '.45 ACP', slot: 25, damage: 66, fireRateMs: 640, magSize: 8, reloadMs: 1800, range: 230, spread: 0.003, scopeZoom: 22, color: '#92400e', fireMode: 'bolt' },
  mosin_nagant: { id: 'mosin_nagant', name: 'Mosin Nagant', category: 'SR', slotKind: 'primary', caliber: '7.62mm', slot: 26, damage: 79, fireRateMs: 910, magSize: 5, reloadMs: 1950, range: 285, spread: 0.002, scopeZoom: 18, color: '#713f12', fireMode: 'bolt' },
  amr: { id: 'amr', name: 'AMR', category: 'SR', slotKind: 'primary', caliber: '.50 BMG', slot: 27, damage: 120, fireRateMs: 1250, magSize: 5, reloadMs: 2500, range: 360, spread: 0.001, scopeZoom: 12, color: '#475569', fireMode: 'bolt', airdropOnly: true, specialTag: 'Anti-Vehicle' },
  dsr: { id: 'dsr', name: 'DSR', category: 'SR', slotKind: 'primary', caliber: '.300 Mag', slot: 28, damage: 95, fireRateMs: 980, magSize: 5, reloadMs: 2050, range: 315, spread: 0.0012, scopeZoom: 15, color: '#1e293b', fireMode: 'bolt' },

  // 4. DESIGNATED MARKSMAN RIFLES (7)
  sks: { id: 'sks', name: 'SKS', category: 'DMR', slotKind: 'primary', caliber: '7.62mm', slot: 29, damage: 53, fireRateMs: 230, magSize: 10, reloadMs: 1750, range: 240, spread: 0.005, scopeZoom: 22, color: '#78350f', fireMode: 'single' },
  mini14: { id: 'mini14', name: 'Mini14', category: 'DMR', slotKind: 'primary', caliber: '5.56mm', slot: 30, damage: 47, fireRateMs: 185, magSize: 20, reloadMs: 1650, range: 245, spread: 0.004, scopeZoom: 22, color: '#475569', fireMode: 'single' },
  slr: { id: 'slr', name: 'SLR', category: 'DMR', slotKind: 'primary', caliber: '7.62mm', slot: 31, damage: 58, fireRateMs: 240, magSize: 10, reloadMs: 1800, range: 250, spread: 0.005, scopeZoom: 20, color: '#334155', fireMode: 'single' },
  vss: { id: 'vss', name: 'VSS', category: 'DMR', slotKind: 'primary', caliber: '9mm', slot: 32, damage: 43, fireRateMs: 110, magSize: 10, reloadMs: 1600, range: 195, spread: 0.006, scopeZoom: 17, color: '#27272a', fireMode: 'auto', suppressedByDefault: true },
  mk14: { id: 'mk14', name: 'Mk14 EBR', category: 'DMR', slotKind: 'primary', caliber: '7.62mm', slot: 33, damage: 61, fireRateMs: 145, magSize: 10, reloadMs: 1850, range: 260, spread: 0.005, scopeZoom: 20, color: '#713f12', fireMode: 'auto', airdropOnly: true },
  qbu: { id: 'qbu', name: 'QBU', category: 'DMR', slotKind: 'primary', caliber: '5.56mm', slot: 34, damage: 48, fireRateMs: 190, magSize: 10, reloadMs: 1680, range: 245, spread: 0.004, scopeZoom: 22, color: '#3f6212', fireMode: 'single' },
  mk12: { id: 'mk12', name: 'Mk12', category: 'DMR', slotKind: 'primary', caliber: '5.56mm', slot: 35, damage: 49, fireRateMs: 180, magSize: 20, reloadMs: 1650, range: 250, spread: 0.004, scopeZoom: 20, color: '#1e293b', fireMode: 'single' },

  // 5. SHOTGUNS (6)
  s686: { id: 's686', name: 'S686', category: 'SG', slotKind: 'primary', caliber: '12 Gauge', slot: 36, damage: 24, pellets: 8, fireRateMs: 220, magSize: 2, reloadMs: 1550, range: 52, spread: 0.055, scopeZoom: 48, color: '#78350f', fireMode: 'pump' },
  s1897: { id: 's1897', name: 'S1897', category: 'SG', slotKind: 'primary', caliber: '12 Gauge', slot: 37, damage: 22, pellets: 8, fireRateMs: 560, magSize: 5, reloadMs: 1750, range: 48, spread: 0.06, scopeZoom: 48, color: '#92400e', fireMode: 'pump' },
  s12k: { id: 's12k', name: 'S12K', category: 'SG', slotKind: 'primary', caliber: '12 Gauge', slot: 38, damage: 20, pellets: 7, fireRateMs: 360, magSize: 8, reloadMs: 1700, range: 48, spread: 0.065, scopeZoom: 48, color: '#7f1d1d', fireMode: 'single' },
  dbs: { id: 'dbs', name: 'DBS', category: 'SG', slotKind: 'primary', caliber: '12 Gauge', slot: 39, damage: 24, pellets: 8, fireRateMs: 290, magSize: 14, reloadMs: 1900, range: 56, spread: 0.052, scopeZoom: 46, color: '#1e293b', fireMode: 'pump' },
  m1014: { id: 'm1014', name: 'M1014', category: 'SG', slotKind: 'primary', caliber: '12 Gauge', slot: 40, damage: 21, pellets: 7, fireRateMs: 310, magSize: 7, reloadMs: 1700, range: 50, spread: 0.06, scopeZoom: 48, color: '#334155', fireMode: 'single' },
  ns2000: { id: 'ns2000', name: 'NS2000', category: 'SG', slotKind: 'primary', caliber: '12 Gauge', slot: 41, damage: 23, pellets: 8, fireRateMs: 420, magSize: 12, reloadMs: 1850, range: 55, spread: 0.054, scopeZoom: 46, color: '#0f172a', fireMode: 'pump' },

  // 6. LIGHT MACHINE GUNS (3)
  m249: { id: 'm249', name: 'M249', category: 'LMG', slotKind: 'primary', caliber: '5.56mm', slot: 42, damage: 44, fireRateMs: 82, magSize: 100, reloadMs: 2400, range: 180, spread: 0.023, scopeZoom: 38, color: '#15803d', fireMode: 'auto' },
  dp28: { id: 'dp28', name: 'DP-28', category: 'LMG', slotKind: 'primary', caliber: '7.62mm', slot: 43, damage: 51, fireRateMs: 112, magSize: 47, reloadMs: 2200, range: 185, spread: 0.018, scopeZoom: 36, color: '#78350f', fireMode: 'auto' },
  mg3: { id: 'mg3', name: 'MG3', category: 'LMG', slotKind: 'primary', caliber: '7.62mm', slot: 44, damage: 42, fireRateMs: 65, magSize: 75, reloadMs: 2500, range: 185, spread: 0.021, scopeZoom: 36, color: '#334155', fireMode: 'auto', airdropOnly: true },

  // 7. PISTOLS / HANDGUNS (7)
  p92: { id: 'p92', name: 'P92', category: 'Pistol', slotKind: 'sidearm', caliber: '9mm', slot: 45, damage: 34, fireRateMs: 200, magSize: 15, reloadMs: 1150, range: 85, spread: 0.018, scopeZoom: 50, color: '#334155', fireMode: 'single' },
  p1911: { id: 'p1911', name: 'P1911', category: 'Pistol', slotKind: 'sidearm', caliber: '.45 ACP', slot: 46, damage: 42, fireRateMs: 220, magSize: 7, reloadMs: 1100, range: 85, spread: 0.017, scopeZoom: 50, color: '#475569', fireMode: 'single' },
  p18c: { id: 'p18c', name: 'P18C', category: 'Pistol', slotKind: 'sidearm', caliber: '9mm', slot: 47, damage: 23, fireRateMs: 70, magSize: 17, reloadMs: 1150, range: 80, spread: 0.025, scopeZoom: 50, color: '#1e293b', fireMode: 'auto' },
  r1895: { id: 'r1895', name: 'R1895', category: 'Pistol', slotKind: 'sidearm', caliber: '7.62mm', slot: 48, damage: 55, fireRateMs: 360, magSize: 7, reloadMs: 1500, range: 100, spread: 0.012, scopeZoom: 48, color: '#78350f', fireMode: 'single' },
  r45: { id: 'r45', name: 'R45', category: 'Pistol', slotKind: 'sidearm', caliber: '.45 ACP', slot: 49, damage: 52, fireRateMs: 290, magSize: 6, reloadMs: 1350, range: 100, spread: 0.013, scopeZoom: 48, color: '#64748b', fireMode: 'single' },
  deagle: { id: 'deagle', name: 'Desert Eagle (Deagle)', category: 'Pistol', slotKind: 'sidearm', caliber: '.50 AE', slot: 50, damage: 62, fireRateMs: 310, magSize: 7, reloadMs: 1300, range: 115, spread: 0.014, scopeZoom: 48, color: '#94a3b8', fireMode: 'single' },
  skorpion: { id: 'skorpion', name: 'Skorpion', category: 'Pistol', slotKind: 'sidearm', caliber: '9mm', slot: 51, damage: 22, fireRateMs: 68, magSize: 20, reloadMs: 1200, range: 90, spread: 0.024, scopeZoom: 46, color: '#27272a', fireMode: 'auto' },

  // 8. SPECIAL WEAPONS (5)
  flare_gun: { id: 'flare_gun', name: 'Flare Gun', category: 'Special', slotKind: 'sidearm', caliber: 'Flare', slot: 52, damage: 12, fireRateMs: 900, magSize: 1, reloadMs: 1800, range: 140, spread: 0.01, scopeZoom: 52, color: '#dc2626', fireMode: 'single', specialTag: 'Calls Airdrop' },
  crossbow: { id: 'crossbow', name: 'Crossbow', category: 'Special', slotKind: 'primary', caliber: 'Bolt/Arrow', slot: 53, damage: 105, fireRateMs: 950, magSize: 1, reloadMs: 1700, range: 150, spread: 0.003, scopeZoom: 32, color: '#78350f', fireMode: 'bolt', suppressedByDefault: true, specialTag: 'Silent Bolt' },
  tactical_crossbow: { id: 'tactical_crossbow', name: 'Tactical Crossbow', category: 'Special', slotKind: 'primary', caliber: 'Bolt/Arrow', slot: 54, damage: 110, fireRateMs: 840, magSize: 1, reloadMs: 1450, range: 175, spread: 0.002, scopeZoom: 26, color: '#0f172a', fireMode: 'bolt', suppressedByDefault: true, specialTag: 'Silent Rail' },
  sawed_off: { id: 'sawed_off', name: 'Sawed-off', category: 'Special', slotKind: 'sidearm', caliber: '12 Gauge', slot: 55, damage: 20, pellets: 6, fireRateMs: 260, magSize: 2, reloadMs: 1450, range: 36, spread: 0.075, scopeZoom: 50, color: '#713f12', fireMode: 'pump' },
  dual_mp7: { id: 'dual_mp7', name: 'Dual MP7', category: 'Special', slotKind: 'primary', caliber: '9mm', slot: 56, damage: 22, pellets: 2, fireRateMs: 75, magSize: 40, reloadMs: 1450, range: 95, spread: 0.032, scopeZoom: 46, color: '#1e293b', fireMode: 'auto', specialTag: 'Dual Akimbo' },

  // 9. MELEE WEAPONS (5 + legacy knife alias)
  pan: { id: 'pan', name: 'Pan', category: 'Melee', slotKind: 'sidearm', caliber: 'Melee', slot: 57, damage: 80, fireRateMs: 420, magSize: 0, reloadMs: 0, range: 3.1, spread: 0.04, scopeZoom: 60, color: '#1e293b', specialTag: 'Blocks Rear Bullets' },
  machete: { id: 'machete', name: 'Machete', category: 'Melee', slotKind: 'sidearm', caliber: 'Melee', slot: 58, damage: 72, fireRateMs: 390, magSize: 0, reloadMs: 0, range: 3.2, spread: 0.04, scopeZoom: 60, color: '#64748b' },
  crowbar: { id: 'crowbar', name: 'Crowbar', category: 'Melee', slotKind: 'sidearm', caliber: 'Melee', slot: 59, damage: 68, fireRateMs: 400, magSize: 0, reloadMs: 0, range: 3.2, spread: 0.04, scopeZoom: 60, color: '#b91c1c' },
  sickle: { id: 'sickle', name: 'Sickle', category: 'Melee', slotKind: 'sidearm', caliber: 'Melee', slot: 60, damage: 70, fireRateMs: 380, magSize: 0, reloadMs: 0, range: 3.1, spread: 0.04, scopeZoom: 60, color: '#94a3b8' },
  dagger: { id: 'dagger', name: 'Dagger', category: 'Melee', slotKind: 'sidearm', caliber: 'Melee', slot: 61, damage: 65, fireRateMs: 340, magSize: 0, reloadMs: 0, range: 3.0, spread: 0.04, scopeZoom: 60, color: '#cbd5e1' },
  knife: { id: 'knife', name: 'Dagger (Classic)', category: 'Melee', slotKind: 'sidearm', caliber: 'Melee', slot: 62, damage: 65, fireRateMs: 350, magSize: 0, reloadMs: 0, range: 3.0, spread: 0.04, scopeZoom: 60, color: '#94a3b8' },
};

export const PRIMARY_WEAPON_IDS: WeaponId[] = (Object.keys(WEAPON_SPECS) as WeaponId[]).filter(
  (id) => WEAPON_SPECS[id].slotKind === 'primary'
);

export const SIDEARM_WEAPON_IDS: WeaponId[] = (Object.keys(WEAPON_SPECS) as WeaponId[]).filter(
  (id) => WEAPON_SPECS[id].slotKind === 'sidearm'
);

export const ALL_WEAPON_IDS: WeaponId[] = Object.keys(WEAPON_SPECS) as WeaponId[];

export function isSniperCategory(category: WeaponCategory): boolean {
  return category === 'SR' || category === 'DMR';
}

export function isShotgunCategory(category: WeaponCategory): boolean {
  return category === 'SG';
}

// =========================================================================
// 10. GUN ATTACHMENTS (SEPARATE CATEGORY — 23 ATTACHMENTS)
// =========================================================================
export type AttachmentSlot = 'optic' | 'muzzle' | 'grip' | 'magazine' | 'stock';

export type AttachmentId =
  | 'red_dot'
  | 'holo_sight'
  | 'scope_2x'
  | 'scope_3x'
  | 'scope_4x'
  | 'scope_6x'
  | 'scope_8x'
  | 'scope_15x'
  | 'compensator'
  | 'flash_hider'
  | 'suppressor'
  | 'angled_foregrip'
  | 'vertical_foregrip'
  | 'half_grip'
  | 'light_grip'
  | 'thumb_grip'
  | 'laser_sight'
  | 'ext_mag'
  | 'quickdraw_mag'
  | 'ext_quickdraw_mag'
  | 'tactical_stock'
  | 'cheek_pad'
  | 'bullet_loop';

export interface AttachmentSpec {
  id: AttachmentId;
  name: string;
  slot: AttachmentSlot;
  shortLabel: string;
  description: string;
  scopeMag?: ScopeMagnification;
  spreadMult?: number;
  recoilMult?: number;
  magBonusRatio?: number;
  reloadMult?: number;
  suppressed?: boolean;
  adsFovBonus?: number;
  accentHex: string;
}

export const ATTACHMENT_SLOT_LABELS: Record<AttachmentSlot, string> = {
  optic: 'Optics & Scopes',
  muzzle: 'Muzzles',
  grip: 'Grips & Rail',
  magazine: 'Magazines',
  stock: 'Stocks & Loops',
};

export const ATTACHMENT_CATALOG: AttachmentSpec[] = [
  // Optics (8)
  { id: 'red_dot', name: 'Red Dot Sight', slot: 'optic', shortLabel: 'Red Dot', description: 'Crisp reflex dot for fast close-range target lock.', scopeMag: 'red_dot', accentHex: '#ef4444' },
  { id: 'holo_sight', name: 'Holographic Sight', slot: 'optic', shortLabel: 'Holo', description: 'Wide holographic window for steady CQC tracking.', scopeMag: 'holo', accentHex: '#f97316' },
  { id: 'scope_2x', name: '2x Scope', slot: 'optic', shortLabel: '2x', description: '2x optical zoom ring for mid-close valley fights.', scopeMag: '2x', accentHex: '#10b981' },
  { id: 'scope_3x', name: '3x Scope', slot: 'optic', shortLabel: '3x', description: '3x clear reticle tuned for AR spray & ridge control.', scopeMag: '3x', accentHex: '#22c55e' },
  { id: 'scope_4x', name: '4x Scope', slot: 'optic', shortLabel: '4x', description: '4x ACOG precision crosshair for AR & DMR.', scopeMag: '4x', accentHex: '#38bdf8' },
  { id: 'scope_6x', name: '6x Scope', slot: 'optic', shortLabel: '6x', description: 'Variable long-range 6x optic for mountain ridges.', scopeMag: '6x', accentHex: '#3b82f6' },
  { id: 'scope_8x', name: '8x Scope', slot: 'optic', shortLabel: '8x', description: 'Long-range 8x sniper glass for high-altitude shots.', scopeMag: '8x', accentHex: '#a855f7' },
  { id: 'scope_15x', name: '15x Scope', slot: 'optic', shortLabel: '15x', description: 'Extreme-range Airdrop 15x ballistic scope.', scopeMag: '15x', accentHex: '#f59e0b' },

  // Muzzles (3)
  { id: 'compensator', name: 'Compensator', slot: 'muzzle', shortLabel: 'Comp', description: '-25% recoil & -20% bullet spread.', spreadMult: 0.8, recoilMult: 0.75, accentHex: '#94a3b8' },
  { id: 'flash_hider', name: 'Flash Hider', slot: 'muzzle', shortLabel: 'Flash', description: 'Hides muzzle flash & trims -12% spread.', spreadMult: 0.88, recoilMult: 0.88, accentHex: '#64748b' },
  { id: 'suppressor', name: 'Suppressor', slot: 'muzzle', shortLabel: 'Supp', description: 'Silences gunshots & conceals radar firing pings.', spreadMult: 0.92, recoilMult: 0.92, suppressed: true, accentHex: '#38bdf8' },

  // Grips / Rail (6)
  { id: 'angled_foregrip', name: 'Angled Foregrip', slot: 'grip', shortLabel: 'Angled', description: 'Faster ADS speed & tighter horizontal spray.', spreadMult: 0.86, recoilMult: 0.84, accentHex: '#cbd5e1' },
  { id: 'vertical_foregrip', name: 'Vertical Foregrip', slot: 'grip', shortLabel: 'Vert Grip', description: '-22% vertical kick during full-auto bursts.', spreadMult: 0.85, recoilMult: 0.78, accentHex: '#475569' },
  { id: 'half_grip', name: 'Half Grip', slot: 'grip', shortLabel: 'Half Grip', description: 'Balanced recoil recovery & spray stability.', spreadMult: 0.88, recoilMult: 0.82, accentHex: '#f59e0b' },
  { id: 'light_grip', name: 'Light Grip', slot: 'grip', shortLabel: 'Light Grip', description: 'Stabilizes single-tap DMR & SKS follow-ups.', spreadMult: 0.82, recoilMult: 0.88, accentHex: '#22c55e' },
  { id: 'thumb_grip', name: 'Thumb Grip', slot: 'grip', shortLabel: 'Thumb', description: 'Quick scope-in & crisp recoil control.', spreadMult: 0.89, recoilMult: 0.86, accentHex: '#0ea5e9' },
  { id: 'laser_sight', name: 'Laser Sight', slot: 'grip', shortLabel: 'Laser', description: 'Tightens hip-fire spread by 30% with red laser beam.', spreadMult: 0.7, recoilMult: 0.95, accentHex: '#ef4444' },

  // Magazines (3)
  { id: 'ext_mag', name: 'Extended Magazine', slot: 'magazine', shortLabel: 'Ext Mag', description: '+35% magazine capacity.', magBonusRatio: 0.35, accentHex: '#fbbf24' },
  { id: 'quickdraw_mag', name: 'Quickdraw Magazine', slot: 'magazine', shortLabel: 'Quick Mag', description: '-30% reload time.', reloadMult: 0.7, accentHex: '#38bdf8' },
  { id: 'ext_quickdraw_mag', name: 'Extended Quickdraw Magazine', slot: 'magazine', shortLabel: 'Ext Quick', description: '+35% mag capacity & -30% reload time.', magBonusRatio: 0.35, reloadMult: 0.7, accentHex: '#a855f7' },

  // Stocks / Cheek / Loops (3)
  { id: 'tactical_stock', name: 'Tactical Stock', slot: 'stock', shortLabel: 'Tac Stock', description: 'Stabilizes M416/Vector/MP5K sway & recoil.', spreadMult: 0.88, recoilMult: 0.84, accentHex: '#64748b' },
  { id: 'cheek_pad', name: 'Cheek Pad', slot: 'stock', shortLabel: 'Cheek Pad', description: 'Reduces SR/DMR scope sway & kick.', spreadMult: 0.8, recoilMult: 0.82, accentHex: '#92400e' },
  { id: 'bullet_loop', name: 'Bullet Loop', slot: 'stock', shortLabel: 'Bullet Loop', description: '-28% reload time on bolt/pump rifles & shotguns.', reloadMult: 0.72, accentHex: '#d97706' },
];

export interface EquippedAttachments {
  optic: AttachmentId | null;
  muzzle: AttachmentId | null;
  grip: AttachmentId | null;
  magazine: AttachmentId | null;
  stock: AttachmentId | null;
}

export const DEFAULT_EQUIPPED_ATTACHMENTS: EquippedAttachments = {
  optic: 'red_dot',
  muzzle: null,
  grip: null,
  magazine: null,
  stock: null,
};

export function getAttachmentSpec(id: AttachmentId | null | undefined): AttachmentSpec | undefined {
  return id ? ATTACHMENT_CATALOG.find((a) => a.id === id) : undefined;
}

// =========================================================================
// COMPLETE VEHICLE ARSENAL (SEDANS, JEEPS, SPORTS, HEAVY, BIKES, WATER, AIR, MOUNT)
// =========================================================================
export type VehicleCategory =
  | 'Sedans'
  | 'Jeeps & SUVs'
  | 'Sports Cars'
  | 'Pickup & Heavy'
  | 'Motorcycles'
  | 'Water Vehicles'
  | 'Flying Vehicles'
  | 'Special Mount';

export type VehicleKind =
  | 'dacia'
  | 'uaz_closed'
  | 'uaz_open'
  | 'uaz_soft'
  | 'uaz'
  | 'thar'
  | 'zima'
  | 'buggy'
  | 'utv'
  | 'monster_truck'
  | 'brdm2'
  | 'mirado'
  | 'mirado_open'
  | 'coupe_rb'
  | 'pickup_closed'
  | 'pickup_open'
  | 'rony'
  | 'mini_bus'
  | 'tukshai'
  | 'motorcycle'
  | 'moto_sidecar'
  | 'scooter'
  | 'quad_atv'
  | 'snowbike'
  | 'snowmobile'
  | 'mountain_bike'
  | 'bicycle_2seat'
  | 'pg117'
  | 'aquarail'
  | 'airboat'
  | 'motor_glider'
  | 'horse';

export interface VehicleSpec {
  id: VehicleKind;
  name: string;
  category: VehicleCategory;
  seats: number;
  maxHp: number;
  topSpeed: number;
  accel: number;
  offroadGrip: number;
  snowGrip: number;
  waterCapable?: boolean;
  flyingCapable?: boolean;
  armored?: boolean;
  hasTyres: boolean;
  tyreCount: number;
  fuelCapacity: number;
  fuelBurnPerSec: number;
  primaryHex: number;
  accentHex: number;
  description: string;
}

export const VEHICLE_CATALOG: VehicleSpec[] = [
  // Sedans
  { id: 'dacia', name: 'Dacia 1300', category: 'Sedans', seats: 4, maxHp: 1200, topSpeed: 31, accel: 20, offroadGrip: 0.78, snowGrip: 0.65, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.75, primaryHex: 0x3b6070, accentHex: 0xd1d5db, description: 'Classic 4-door slate-teal sedan with fast highway speed & chrome trim.' },

  // Jeeps / Off-Road / SUVs
  { id: 'uaz_closed', name: 'UAZ (Closed Top)', category: 'Jeeps & SUVs', seats: 4, maxHp: 1650, topSpeed: 28, accel: 17, offroadGrip: 0.96, snowGrip: 0.88, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.9, primaryHex: 0x4b5336, accentHex: 0x9ca3af, description: 'Closed steel-roof 4x4 with roof rack, bull bar & fog lights.' },
  { id: 'uaz_open', name: 'UAZ (Open Top)', category: 'Jeeps & SUVs', seats: 4, maxHp: 1550, topSpeed: 29, accel: 18, offroadGrip: 0.96, snowGrip: 0.86, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.88, primaryHex: 0x525b3a, accentHex: 0xf59e0b, description: 'Open-top patrol UAZ with exposed roll cage & quick squad exit.' },
  { id: 'uaz_soft', name: 'UAZ (Soft Top)', category: 'Jeeps & SUVs', seats: 4, maxHp: 1600, topSpeed: 28, accel: 17.5, offroadGrip: 0.96, snowGrip: 0.87, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.88, primaryHex: 0x454f34, accentHex: 0x78716c, description: 'Canvas-top off-road UAZ built for rugged mountain passes.' },
  { id: 'zima', name: 'Zima UAZ', category: 'Jeeps & SUVs', seats: 4, maxHp: 1700, topSpeed: 29, accel: 18, offroadGrip: 0.95, snowGrip: 0.98, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.85, primaryHex: 0xe2e8f0, accentHex: 0x1e293b, description: 'Snow-spec 4x4 SUV with spiked winter tyres for Shimla & Spiti.' },
  { id: 'thar', name: 'Himalayan Thar 4x4', category: 'Jeeps & SUVs', seats: 4, maxHp: 1600, topSpeed: 29, accel: 19, offroadGrip: 0.97, snowGrip: 0.9, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.85, primaryHex: 0x991b1b, accentHex: 0x111827, description: 'Himachal trail-rated 4x4 jeep with snorkel & high clearance.' },
  { id: 'buggy', name: 'Buggy', category: 'Jeeps & SUVs', seats: 2, maxHp: 950, topSpeed: 32, accel: 23, offroadGrip: 0.98, snowGrip: 0.85, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.72, primaryHex: 0xd97706, accentHex: 0x1e293b, description: 'Lightweight tubular dune/trail buggy with agile hill climb.' },
  { id: 'utv', name: 'UTV', category: 'Jeeps & SUVs', seats: 4, maxHp: 1100, topSpeed: 30, accel: 22, offroadGrip: 0.98, snowGrip: 0.9, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.68, primaryHex: 0x365314, accentHex: 0x84cc16, description: '4-seat quiet tactical utility off-roader for valley flanks.' },
  { id: 'monster_truck', name: 'Monster Truck', category: 'Jeeps & SUVs', seats: 4, maxHp: 2200, topSpeed: 30, accel: 20, offroadGrip: 1.0, snowGrip: 0.96, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 1.1, primaryHex: 0x1d4ed8, accentHex: 0xd1d5db, description: 'Cobalt lifted truck with oversized chevron mud tyres & tubular suspension.' },
  { id: 'brdm2', name: 'BRDM-2 Armoured Vehicle', category: 'Jeeps & SUVs', seats: 4, maxHp: 3200, topSpeed: 25, accel: 14, offroadGrip: 0.98, snowGrip: 0.94, waterCapable: true, armored: true, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 1.15, primaryHex: 0x3f4f38, accentHex: 0x1f2937, description: 'Bullet-resistant amphibious armoured scout vehicle (Flare Drop).' },

  // Sports Cars
  { id: 'mirado', name: 'Mirado', category: 'Sports Cars', seats: 4, maxHp: 1150, topSpeed: 38, accel: 26, offroadGrip: 0.72, snowGrip: 0.58, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 1.0, primaryHex: 0xc2410c, accentHex: 0xe5e7eb, description: 'Burnt-orange classic fastback muscle car with blazing top speed.' },
  { id: 'mirado_open', name: 'Mirado (Open Top)', category: 'Sports Cars', seats: 4, maxHp: 1100, topSpeed: 38, accel: 26.5, offroadGrip: 0.72, snowGrip: 0.58, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 1.0, primaryHex: 0xb91c1c, accentHex: 0xfef08a, description: 'Convertible muscle fastback with unobstructed squad visibility.' },
  { id: 'coupe_rb', name: 'Coupe RB', category: 'Sports Cars', seats: 2, maxHp: 1100, topSpeed: 40, accel: 28, offroadGrip: 0.74, snowGrip: 0.6, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 1.05, primaryHex: 0xfacc15, accentHex: 0x0f172a, description: '2-seat super-coupe boasting the fastest road speed on the map.' },

  // Pickup Trucks & Heavy
  { id: 'pickup_closed', name: 'Pickup (Closed Top)', category: 'Pickup & Heavy', seats: 4, maxHp: 1500, topSpeed: 28, accel: 18, offroadGrip: 0.94, snowGrip: 0.85, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.88, primaryHex: 0x7f1d1d, accentHex: 0xd6d3d1, description: 'Hard-cab 4x4 pickup truck with rugged rear bed.' },
  { id: 'pickup_open', name: 'Pickup (Open Top)', category: 'Pickup & Heavy', seats: 4, maxHp: 1450, topSpeed: 29, accel: 18.5, offroadGrip: 0.94, snowGrip: 0.85, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.88, primaryHex: 0x9a3412, accentHex: 0xfef3c7, description: 'Open-bed off-road pickup allowing squad bed riders.' },
  { id: 'rony', name: 'Rony 4x4', category: 'Pickup & Heavy', seats: 4, maxHp: 1550, topSpeed: 28, accel: 18, offroadGrip: 0.95, snowGrip: 0.86, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.85, primaryHex: 0x15803d, accentHex: 0xfde047, description: 'Compact mountain pickup truck engineered for steep switchbacks.' },
  { id: 'mini_bus', name: 'Mini Bus', category: 'Pickup & Heavy', seats: 4, maxHp: 2000, topSpeed: 24, accel: 13, offroadGrip: 0.76, snowGrip: 0.65, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.95, primaryHex: 0x0284c7, accentHex: 0xf8fafc, description: 'High-HP camper van providing rolling cover for an entire squad.' },
  { id: 'tukshai', name: 'Tukshai', category: 'Pickup & Heavy', seats: 3, maxHp: 850, topSpeed: 25, accel: 17, offroadGrip: 0.78, snowGrip: 0.68, hasTyres: true, tyreCount: 3, fuelCapacity: 100, fuelBurnPerSec: 0.55, primaryHex: 0xf59e0b, accentHex: 0x166534, description: 'Three-wheeled rickshaw cruiser nimble through narrow alleys.' },

  // Motorcycles / Bikes
  { id: 'motorcycle', name: 'Motorcycle', category: 'Motorcycles', seats: 2, maxHp: 750, topSpeed: 37, accel: 27, offroadGrip: 0.9, snowGrip: 0.72, hasTyres: true, tyreCount: 2, fuelCapacity: 100, fuelBurnPerSec: 0.5, primaryHex: 0x18181b, accentHex: 0xdc2626, description: 'High-speed 2-wheel sport bike ideal for jumps & rapid flanks.' },
  { id: 'moto_sidecar', name: 'Motorcycle with Sidecar', category: 'Motorcycles', seats: 3, maxHp: 880, topSpeed: 33, accel: 23, offroadGrip: 0.88, snowGrip: 0.75, hasTyres: true, tyreCount: 3, fuelCapacity: 100, fuelBurnPerSec: 0.6, primaryHex: 0x1f2937, accentHex: 0xf59e0b, description: 'Matte-black adventure bike with X-beam headlight & 3rd-wheel sidecar.' },
  { id: 'scooter', name: 'Scooter', category: 'Motorcycles', seats: 2, maxHp: 680, topSpeed: 27, accel: 19, offroadGrip: 0.75, snowGrip: 0.65, hasTyres: true, tyreCount: 2, fuelCapacity: 100, fuelBurnPerSec: 0.45, primaryHex: 0x0ea5e9, accentHex: 0xf8fafc, description: 'Light city scooter for quiet compound-to-compound rotations.' },
  { id: 'quad_atv', name: 'Quad Bike (ATV)', category: 'Motorcycles', seats: 2, maxHp: 900, topSpeed: 31, accel: 24, offroadGrip: 0.98, snowGrip: 0.9, hasTyres: true, tyreCount: 4, fuelCapacity: 100, fuelBurnPerSec: 0.58, primaryHex: 0xef4444, accentHex: 0x18181b, description: '4-wheel all-terrain quad built for steep ridges & boulders.' },
  { id: 'snowbike', name: 'Snowbike', category: 'Motorcycles', seats: 2, maxHp: 750, topSpeed: 33, accel: 25, offroadGrip: 0.86, snowGrip: 1.0, hasTyres: true, tyreCount: 2, fuelCapacity: 100, fuelBurnPerSec: 0.55, primaryHex: 0xf8fafc, accentHex: 0x2563eb, description: 'Front-ski + rear-tread motorcycle dominating Shimla & Manali snow.' },
  { id: 'snowmobile', name: 'Snowmobile', category: 'Motorcycles', seats: 2, maxHp: 850, topSpeed: 34, accel: 26, offroadGrip: 0.84, snowGrip: 1.0, hasTyres: false, tyreCount: 0, fuelCapacity: 100, fuelBurnPerSec: 0.6, primaryHex: 0xe2e8f0, accentHex: 0x0284c7, description: 'Dual-ski tracked snow cruiser immune to tyre punctures.' },
  { id: 'mountain_bike', name: 'Mountain Bike', category: 'Motorcycles', seats: 1, maxHp: 450, topSpeed: 22, accel: 18, offroadGrip: 0.95, snowGrip: 0.85, hasTyres: false, tyreCount: 2, fuelCapacity: 100, fuelBurnPerSec: 0, primaryHex: 0x16a34a, accentHex: 0x18181b, description: 'Silent fuel-free pedal MTB with stealth rotation & high jump.' },
  { id: 'bicycle_2seat', name: '2-Seat Bicycle', category: 'Motorcycles', seats: 2, maxHp: 480, topSpeed: 21, accel: 17, offroadGrip: 0.92, snowGrip: 0.82, hasTyres: false, tyreCount: 2, fuelCapacity: 100, fuelBurnPerSec: 0, primaryHex: 0xf59e0b, accentHex: 0x1e293b, description: 'Tandem silent bicycle for duo stealth flanks with zero fuel use.' },

  // Water Vehicles
  { id: 'pg117', name: 'PG-117 Speedboat', category: 'Water Vehicles', seats: 4, maxHp: 1500, topSpeed: 33, accel: 20, offroadGrip: 0.4, snowGrip: 0.4, waterCapable: true, hasTyres: false, tyreCount: 0, fuelCapacity: 100, fuelBurnPerSec: 0.85, primaryHex: 0x4b635a, accentHex: 0x854d0e, description: 'Armoured V-hull speedboat with searchlight windshield & stern prop.' },
  { id: 'aquarail', name: 'Aquarail / Jet Ski', category: 'Water Vehicles', seats: 2, maxHp: 900, topSpeed: 36, accel: 26, offroadGrip: 0.4, snowGrip: 0.4, waterCapable: true, hasTyres: false, tyreCount: 0, fuelCapacity: 100, fuelBurnPerSec: 0.72, primaryHex: 0xfacc15, accentHex: 0x0f172a, description: 'High-agility water jet ski skimming fast along Beas River & Bilaspur Lake.' },
  { id: 'airboat', name: 'Airboat', category: 'Water Vehicles', seats: 4, maxHp: 1250, topSpeed: 31, accel: 21, offroadGrip: 0.72, snowGrip: 0.7, waterCapable: true, hasTyres: false, tyreCount: 0, fuelCapacity: 100, fuelBurnPerSec: 0.85, primaryHex: 0x64748b, accentHex: 0xf97316, description: 'Cage-propeller amphibious swamp boat crossing both riverbanks & water.' },

  // Flying Vehicles
  { id: 'motor_glider', name: 'Motor Glider', category: 'Flying Vehicles', seats: 2, maxHp: 1100, topSpeed: 38, accel: 16, offroadGrip: 0.8, snowGrip: 0.8, flyingCapable: true, hasTyres: true, tyreCount: 3, fuelCapacity: 100, fuelBurnPerSec: 0.95, primaryHex: 0x1d4ed8, accentHex: 0xfef08a, description: 'Twin-seat powered ultralight glider that lifts off into the Himachal sky!' },

  // Special Mount
  { id: 'horse', name: 'Horse Mount', category: 'Special Mount', seats: 1, maxHp: 750, topSpeed: 24, accel: 22, offroadGrip: 1.0, snowGrip: 0.96, hasTyres: false, tyreCount: 0, fuelCapacity: 100, fuelBurnPerSec: 0, primaryHex: 0x78350f, accentHex: 0x27272a, description: 'Loyal Himalayan mountain steed with zero fuel use & shoot-from-saddle.' },
];

export const VEHICLE_SPEC_MAP: Record<VehicleKind, VehicleSpec> = VEHICLE_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<VehicleKind, VehicleSpec>
);
// Keep legacy 'uaz' alias pointed to uaz_closed cleanly
VEHICLE_SPEC_MAP.uaz = { ...VEHICLE_SPEC_MAP.uaz_closed, id: 'uaz', name: 'UAZ Field Cruiser' };

export interface VehicleSkinItem {
  id: string;
  name: string;
  rarity: SkinRarity;
  primaryHex: number;
  accentHex: number;
  cssColor: string;
  metalness: number;
  roughness: number;
  clearcoat?: number;
  emissiveHex?: number;
  unlockSource?: 'starter' | 'pass' | 'crate' | 'spin' | 'rp_shop';
  preferredVehicleKind?: VehicleKind;
}

export const VEHICLE_SKIN_CATALOG: VehicleSkinItem[] = [
  { id: 'veh_factory', name: 'Factory Matte Paint', rarity: 'Common', primaryHex: 0x0, accentHex: 0x0, cssColor: '#64748b', metalness: 0.35, roughness: 0.45, clearcoat: 0.45, unlockSource: 'starter', preferredVehicleKind: 'thar' },
  { id: 'veh_azure_roadster', name: 'Azure Horizon Roadster', rarity: 'Mythic', primaryHex: 0x0ea5e9, accentHex: 0xdc2626, cssColor: '#0ea5e9', metalness: 0.82, roughness: 0.14, clearcoat: 1.0, emissiveHex: 0x0369a1, unlockSource: 'starter', preferredVehicleKind: 'coupe_rb' },
  { id: 'veh_pearl_ev', name: 'Aero Pearl EV SUV', rarity: 'Mythic', primaryHex: 0xf8fafc, accentHex: 0xbef264, cssColor: '#e2e8f0', metalness: 0.72, roughness: 0.16, clearcoat: 1.0, unlockSource: 'starter', preferredVehicleKind: 'zima' },
  { id: 'veh_legacy_mirado', name: 'Graphite Legacy Mirado', rarity: 'Epic', primaryHex: 0x3f4652, accentHex: 0xe2e8f0, cssColor: '#475569', metalness: 0.8, roughness: 0.18, clearcoat: 1.0, unlockSource: 'starter', preferredVehicleKind: 'mirado_open' },
  { id: 'veh_inferno_flame', name: 'Inferno Flame Muscle', rarity: 'Mythic', primaryHex: 0x18181b, accentHex: 0xf97316, cssColor: '#f97316', metalness: 0.78, roughness: 0.16, clearcoat: 1.0, emissiveHex: 0x7c2d12, unlockSource: 'starter', preferredVehicleKind: 'mirado' },
  { id: 'veh_venom_buggy', name: 'Venom Blitz Buggy', rarity: 'Epic', primaryHex: 0x84cc16, accentHex: 0x1e293b, cssColor: '#84cc16', metalness: 0.68, roughness: 0.22, clearcoat: 0.9, emissiveHex: 0x365314, unlockSource: 'starter', preferredVehicleKind: 'buggy' },
  { id: 'veh_capsule_moto', name: 'Aero Capsule Bike', rarity: 'Epic', primaryHex: 0xf1f5f9, accentHex: 0xdc2626, cssColor: '#f8fafc', metalness: 0.7, roughness: 0.18, clearcoat: 1.0, unlockSource: 'starter', preferredVehicleKind: 'motorcycle' },
  { id: 'veh_glacier_uaz', name: 'Wintertime Glacier UAZ', rarity: 'Mythic', primaryHex: 0x7dd3fc, accentHex: 0x1e3a5f, cssColor: '#38bdf8', metalness: 0.74, roughness: 0.2, clearcoat: 1.0, emissiveHex: 0x0c4a6e, unlockSource: 'starter', preferredVehicleKind: 'uaz_closed' },
  { id: 'veh_alpine_olive', name: 'Pahadi Spec-Ops Olive', rarity: 'Rare', primaryHex: 0x365314, accentHex: 0x84cc16, cssColor: '#4d7c0f', metalness: 0.3, roughness: 0.52, clearcoat: 0.35, unlockSource: 'starter', preferredVehicleKind: 'uaz_closed' },
  { id: 'veh_crimson_carbon', name: 'Shimla Crimson Carbon', rarity: 'Epic', primaryHex: 0xb91c1c, accentHex: 0x18181b, cssColor: '#dc2626', metalness: 0.62, roughness: 0.22, clearcoat: 1.0, unlockSource: 'pass', preferredVehicleKind: 'coupe_rb' },
  { id: 'veh_glacier_blue', name: 'Spiti Glacier Metallic', rarity: 'Mythic', primaryHex: 0x0284c7, accentHex: 0xe0f2fe, cssColor: '#38bdf8', metalness: 0.78, roughness: 0.16, clearcoat: 1.0, emissiveHex: 0x0369a1, unlockSource: 'crate', preferredVehicleKind: 'dacia' },
  { id: 'veh_cyber_violet', name: 'Chamba Cyber Neon GT', rarity: 'Mythic', primaryHex: 0x5b21b6, accentHex: 0x22d3ee, cssColor: '#8b5cf6', metalness: 0.74, roughness: 0.18, clearcoat: 1.0, emissiveHex: 0x4c1d95, unlockSource: 'spin', preferredVehicleKind: 'mirado' },
  { id: 'veh_papaya_gt', name: 'Solang McLaren Papaya', rarity: 'Mythic', primaryHex: 0xea580c, accentHex: 0x111827, cssColor: '#f97316', metalness: 0.76, roughness: 0.15, clearcoat: 1.0, unlockSource: 'pass', preferredVehicleKind: 'coupe_rb' },
  { id: 'veh_emerald_carbon', name: 'Dharamshala Emerald V12', rarity: 'Mythic', primaryHex: 0x059669, accentHex: 0xfacc15, cssColor: '#10b981', metalness: 0.75, roughness: 0.17, clearcoat: 1.0, unlockSource: 'crate', preferredVehicleKind: 'mirado' },
  { id: 'veh_pharaoh_gold', name: 'Kangra Pharaoh 24K Gold', rarity: 'Conqueror', primaryHex: 0xd97706, accentHex: 0xfef08a, cssColor: '#f59e0b', metalness: 0.92, roughness: 0.12, clearcoat: 1.0, emissiveHex: 0x78350f, unlockSource: 'spin', preferredVehicleKind: 'coupe_rb' },
  { id: 'veh_rp_uaz_sovereign', name: 'Sovereign Royal UAZ', rarity: 'Mythic', primaryHex: 0x1e3a8a, accentHex: 0xf59e0b, cssColor: '#2563eb', metalness: 0.78, roughness: 0.16, clearcoat: 1.0, emissiveHex: 0x172554, unlockSource: 'pass', preferredVehicleKind: 'uaz_closed' },
  { id: 'veh_rp_coupe_valkyrie', name: 'Radiant Valkyrie Coupe', rarity: 'Mythic', primaryHex: 0xf8fafc, accentHex: 0xfacc15, cssColor: '#facc15', metalness: 0.82, roughness: 0.14, clearcoat: 1.0, emissiveHex: 0x713f12, unlockSource: 'pass', preferredVehicleKind: 'coupe_rb' },
  { id: 'veh_rp_thar_obsidian', name: 'Bone Protocol Thar', rarity: 'Epic', primaryHex: 0x18181b, accentHex: 0xf43f5e, cssColor: '#e11d48', metalness: 0.68, roughness: 0.2, clearcoat: 0.95, emissiveHex: 0x4c0519, unlockSource: 'pass', preferredVehicleKind: 'thar' },
  { id: 'veh_rp_moto_inferno', name: 'Solang Frost Moto', rarity: 'Epic', primaryHex: 0x0ea5e9, accentHex: 0x09090b, cssColor: '#0ea5e9', metalness: 0.74, roughness: 0.18, clearcoat: 1.0, emissiveHex: 0x0c4a6e, unlockSource: 'rp_shop', preferredVehicleKind: 'motorcycle' },
];

export const DEFAULT_VEHICLE_SKIN = 'veh_factory';

export interface DropZoneInfo {
  id: HimachalDistrict;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  elevationLabel: string;
  tier: 'High Loot' | 'Hot Drop' | 'Tactical';
}

// Single Unified Map: "Himachal Pradesh" covering all 12 official districts across the relief map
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
    name: 'Kangra & Dharamshala',
    subtitle: 'Kangra Fort, Dhauladhar Foothills & Stadium Ridge',
    x: -162,
    z: 0,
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
    id: 'Hamirpur',
    name: 'Hamirpur & Sujanpur',
    subtitle: 'Hamirpur Ridge, Chaugan Meadow & Sujanpur Tira',
    x: 126,
    z: 36,
    elevationLabel: '790 m',
    tier: 'Hot Drop',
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
    name: 'Solan Hills',
    subtitle: 'Kasauli Pine Hills, Ridge Roads & Pines',
    x: 112,
    z: 158,
    elevationLabel: '1,550 m',
    tier: 'Tactical',
  },
  {
    id: 'Sirmaur',
    name: 'Sirmaur Nahan',
    subtitle: 'Renuka Lake, Nahan Forest & Shivalik Valleys',
    x: 192,
    z: 168,
    elevationLabel: '932 m',
    tier: 'Tactical',
  },
];

export interface HimachalHistoricSite {
  id: string;
  name: string;
  shortLabel: string;
  district: HimachalDistrict;
  era: string;
  kind: 'cantonment' | 'uprising' | 'frontier' | 'barracks';
  description: string;
  x: number;
  z: number;
}

// Authentic 1900s-2000s Himachal Pradesh cantonments, uprisings & frontier-sector locations
export const HIMACHAL_HISTORIC_SITES: HimachalHistoricSite[] = [
  {
    id: 'hist_subathu',
    name: 'Subathu Cantonment',
    shortLabel: 'Subathu',
    district: 'Solan',
    era: '1815 / 1900s',
    kind: 'cantonment',
    description: 'Oldest Himachal garrison & 14th Gorkha Training Centre ridge.',
    x: 84,
    z: 132,
  },
  {
    id: 'hist_kasauli',
    name: 'Kasauli Cantonment',
    shortLabel: 'Kasauli',
    district: 'Solan',
    era: '1842 / 1900s',
    kind: 'cantonment',
    description: 'High pine military ridge depot & historic lookout station.',
    x: 128,
    z: 146,
  },
  {
    id: 'hist_dagshai',
    name: 'Dagshai Barracks',
    shortLabel: 'Dagshai',
    district: 'Solan',
    era: '1847 / 1920s',
    kind: 'barracks',
    description: 'Stone hill barracks, cellular prison compound & parade ridge.',
    x: 102,
    z: 174,
  },
  {
    id: 'hist_jutogh',
    name: 'Jutogh Cantonment',
    shortLabel: 'Jutogh',
    district: 'Shimla',
    era: '1857 / 1900s',
    kind: 'cantonment',
    description: 'Strategic Shimla hill garrison overlooking the western ridge.',
    x: 142,
    z: -124,
  },
  {
    id: 'hist_dhami',
    name: 'Dhami Ridge',
    shortLabel: 'Dhami 39',
    district: 'Shimla',
    era: '1939',
    kind: 'uprising',
    description: '1939 Dhami Satyagraha & Praja Mandal clash memorial ridge.',
    x: 186,
    z: -118,
  },
  {
    id: 'hist_bakloh',
    name: 'Bakloh Station',
    shortLabel: 'Bakloh',
    district: 'Chamba',
    era: '1866 / 1900s',
    kind: 'cantonment',
    description: 'Historic Gorkha military station across Chamba pine valleys.',
    x: -168,
    z: -86,
  },
  {
    id: 'hist_yol',
    name: 'Yol Camp & Cantt',
    shortLabel: 'Yol Camp',
    district: 'Kangra',
    era: '1940s WWII',
    kind: 'barracks',
    description: 'WWII cantonment & POW camp at the foot of Dhauladhar peaks.',
    x: -132,
    z: -24,
  },
  {
    id: 'hist_pajhota',
    name: 'Pajhota Sector',
    shortLabel: 'Pajhota 42',
    district: 'Sirmaur',
    era: '1942',
    kind: 'uprising',
    description: '1942 Quit India Pajhota uprising valley & stone watchtowers.',
    x: 168,
    z: 148,
  },
  {
    id: 'hist_shipki_la',
    name: 'Shipki La Pass',
    shortLabel: 'Shipki La',
    district: 'Kinnaur',
    era: '1962',
    kind: 'frontier',
    description: 'High-altitude Indo-Tibet border pass & frontier bunker ridge.',
    x: 204,
    z: -74,
  },
  {
    id: 'hist_kaurik',
    name: 'Kaurik Outpost',
    shortLabel: 'Kaurik LAC',
    district: 'LahaulSpiti',
    era: '1970s–2000s',
    kind: 'frontier',
    description: 'Remote Spiti Valley LAC border outpost & fortified ridge.',
    x: 78,
    z: -194,
  },
];

export interface RecallTowerConfig {
  id: string;
  name: string;
  x: number;
  z: number;
}

export interface RecallTowerState extends RecallTowerConfig {
  ready: boolean;
  cooldownSec: number;
}

export const RECALL_COOLDOWN_SEC = 45;
export const RECALL_CLOSE_ZONE_STAGE = 3;
export const RECALL_CLOSE_SEC = 480;
export const MAX_RECALLS_PER_PLAYER = 2;

export const RECALL_TOWERS: RecallTowerConfig[] = [
  { id: 'recall_shimla', name: 'Shimla Tower', x: 152, z: -140 },
  { id: 'recall_manali', name: 'Manali Tower', x: -156, z: -154 },
  { id: 'recall_kangra', name: 'Kangra Tower', x: -146, z: 14 },
  { id: 'recall_central', name: 'Mandi Tower', x: 14, z: -26 },
  { id: 'recall_south', name: 'Solan Tower', x: 24, z: 118 },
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
// 9-CATEGORY SKIN SYSTEM, MYTHIC X-SUITS, PLANE SKINS & LEVEL 1-100 TRACK
// =========================================================================
export type LobbyThemeId =
  | 'golden_waterfall'
  | 'twilight_citadel'
  | 'verdant_shrine'
  | 'alpine_station'
  | 'himachal_ridge';

export const LOBBY_THEMES: Array<{ id: LobbyThemeId; label: string; accent: string }> = [
  { id: 'golden_waterfall', label: 'Golden Temple', accent: '#f59e0b' },
  { id: 'twilight_citadel', label: 'Twilight Citadel', accent: '#f43f5e' },
  { id: 'verdant_shrine', label: 'Verdant Shrine', accent: '#4ade80' },
  { id: 'alpine_station', label: 'Alpine Station', accent: '#38bdf8' },
  { id: 'himachal_ridge', label: 'Himachal Ridge', accent: '#a3e635' },
];

export type SkinCategory =
  | 'xsuit'
  | 'outfit'
  | 'gun'
  | 'bag'
  | 'helmet'
  | 'cap'
  | 'pants'
  | 'parachute'
  | 'plane'
  | 'throwable';

export type SkinRarity = 'Common' | 'Rare' | 'Epic' | 'Mythic' | 'Conqueror';

export type SkinGender = 'unisex' | 'male' | 'female';

export interface SkinItem {
  id: string;
  name: string;
  category: SkinCategory;
  rarity: SkinRarity;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  cssColor: string;
  unlockSource: 'starter' | 'level' | 'pass' | 'crate' | 'spin' | 'rp_shop';
  unlockLevel?: number;
  gender?: SkinGender;
  linkedCreatureId?: CreatureId;
  previewWeaponId?: WeaponId;
  upgradable?: boolean;
  description?: string;
}

export interface XSuitSpec {
  id: string;
  name: string;
  title: string;
  rarity: 'Mythic' | 'Conqueror';
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  auraHex: number;
  wingStyle: 'pharaoh' | 'raven' | 'poseidon' | 'ignis' | 'jester' | 'verdant' | 'twilight' | 'none';
  cssColor: string;
  unlockSource: 'starter' | 'pass' | 'crate' | 'spin';
  unlockLevel?: number;
  linkedCreatureId?: CreatureId;
}

export const XSUIT_CATALOG: XSuitSpec[] = [
  {
    id: 'xsuit_none',
    name: 'No X-Suit (Operator Look)',
    title: 'Show Selected Hero Outfit',
    rarity: 'Mythic',
    primaryHex: 0x334155,
    secondaryHex: 0x1e293b,
    accentHex: 0x94a3b8,
    auraHex: 0x38bdf8,
    wingStyle: 'none',
    cssColor: '#64748b',
    unlockSource: 'starter',
  },
  {
    id: 'xsuit_pharaoh',
    name: 'Golden Pharaoh X-Suit',
    title: 'Lv.1-5 Sun Wings & Solar Falcon Aura',
    rarity: 'Conqueror',
    primaryHex: 0xd9a838,
    secondaryHex: 0x1a2c6b,
    accentHex: 0xf7d87c,
    auraHex: 0xffd15c,
    wingStyle: 'pharaoh',
    cssColor: '#f59e0b',
    unlockSource: 'starter',
  },
  {
    id: 'xsuit_verdant',
    name: 'Verdant Sylvan X-Suit',
    title: 'Lv.1-5 Antler Diadem & Spirit Stag VFX',
    rarity: 'Conqueror',
    primaryHex: 0xf2f0e8,
    secondaryHex: 0x2b7a4b,
    accentHex: 0x9bff4d,
    auraHex: 0x52ff8a,
    wingStyle: 'verdant',
    cssColor: '#4ade80',
    unlockSource: 'starter',
    linkedCreatureId: 'woman_solar_valkyrie',
  },
  {
    id: 'xsuit_twilight',
    name: 'Twilight Sovereign X-Suit',
    title: 'Lv.1-5 Horned Crown & Runic Twin Blades',
    rarity: 'Conqueror',
    primaryHex: 0x1b2133,
    secondaryHex: 0x2b4d96,
    accentHex: 0xe2b659,
    auraHex: 0x5aaeff,
    wingStyle: 'twilight',
    cssColor: '#60a5fa',
    unlockSource: 'spin',
  },
  {
    id: 'xsuit_blood_raven',
    name: 'Blood Raven X-Suit',
    title: 'Crimson Feathered Wings & Halo',
    rarity: 'Mythic',
    primaryHex: 0x991b1b,
    secondaryHex: 0x09090b,
    accentHex: 0xf43f5e,
    auraHex: 0xef4444,
    wingStyle: 'raven',
    cssColor: '#dc2626',
    unlockSource: 'pass',
    unlockLevel: 100,
  },
  {
    id: 'xsuit_glacier_poseidon',
    name: 'Ocean Archlord X-Suit',
    title: 'Glacier Crystal Wings & Frost Ring',
    rarity: 'Mythic',
    primaryHex: 0x0284c7,
    secondaryHex: 0x0f172a,
    accentHex: 0x67e8f9,
    auraHex: 0x38bdf8,
    wingStyle: 'poseidon',
    cssColor: '#38bdf8',
    unlockSource: 'crate',
  },
  {
    id: 'xsuit_shimla_ignis',
    name: 'Shimla Ignis X-Suit',
    title: 'Flame Dragon Wings & Ember Aura',
    rarity: 'Mythic',
    primaryHex: 0xea580c,
    secondaryHex: 0x1c1917,
    accentHex: 0xfacc15,
    auraHex: 0xf97316,
    wingStyle: 'ignis',
    cssColor: '#f97316',
    unlockSource: 'pass',
    unlockLevel: 50,
    linkedCreatureId: 'woman_solar_valkyrie',
  },
  {
    id: 'xsuit_arcane_jester',
    name: 'Arcane Jester X-Suit',
    title: 'Violet-Cyan Prism Wings & Stars',
    rarity: 'Mythic',
    primaryHex: 0x6d28d9,
    secondaryHex: 0x111827,
    accentHex: 0x22d3ee,
    auraHex: 0xa855f7,
    wingStyle: 'jester',
    cssColor: '#a855f7',
    unlockSource: 'spin',
  },
];

export interface EquippedSkins {
  bag: string;
  gun: string;
  cap: string;
  helmet: string;
  outfit: string;
  pants: string;
  parachute: string;
  vehicle?: string;
  xsuit?: string;
  plane?: string;
  throwable?: string;
}

export const DEFAULT_EQUIPPED_SKINS: EquippedSkins = {
  bag: 'bag_ranger',
  gun: 'gun_m416_glacier',
  cap: 'cap_olive',
  helmet: 'helm_ranger',
  outfit: 'outfit_ranger',
  pants: 'pants_cargo',
  parachute: 'chute_snow_peak',
  vehicle: 'veh_azure_roadster',
  xsuit: 'xsuit_pharaoh',
  plane: 'plane_hercules',
  throwable: 'throw_golden_melody',
};

export const SKIN_CATEGORY_LABELS: Record<SkinCategory, string> = {
  xsuit: 'Mythic X-Suits',
  outfit: 'RP Suits & Outfits',
  gun: 'Gun Skins',
  bag: 'Backpack Skins',
  helmet: 'Helmet Skins',
  cap: 'Cap Skins',
  pants: 'Pants & Belt',
  parachute: 'Parachutes',
  plane: 'Drop Planes',
  throwable: 'Throwables',
};

export const ALL_SKIN_CATALOG: SkinItem[] = [
  // 0. MYTHIC X-SUITS
  ...XSUIT_CATALOG.map((xs) => ({
    id: xs.id,
    name: xs.name,
    category: 'xsuit' as const,
    rarity: xs.rarity,
    primaryHex: xs.primaryHex,
    secondaryHex: xs.secondaryHex,
    accentHex: xs.accentHex,
    cssColor: xs.cssColor,
    unlockSource: xs.unlockSource,
    unlockLevel: xs.unlockLevel,
    linkedCreatureId: xs.linkedCreatureId,
  })),

  // 1. OUTFIT / RP SUITS
  { id: 'outfit_ranger', name: 'Character Signature Look', category: 'outfit', rarity: 'Common', primaryHex: 0x3f6212, secondaryHex: 0x1e293b, accentHex: 0x65a30d, cssColor: '#4d7c0f', unlockSource: 'starter', gender: 'unisex' },
  { id: 'outfit_ronin_white', name: 'Alpine Ronin White Coat', category: 'outfit', rarity: 'Mythic', primaryHex: 0xf1f5f9, secondaryHex: 0x27272a, accentHex: 0xd97706, cssColor: '#f8fafc', unlockSource: 'starter', gender: 'unisex' },
  { id: 'outfit_obsidian_shadow', name: 'Obsidian Shadow Suit', category: 'outfit', rarity: 'Mythic', primaryHex: 0x18181b, secondaryHex: 0x312e81, accentHex: 0x38bdf8, cssColor: '#27272a', unlockSource: 'starter', gender: 'unisex' },
  { id: 'outfit_royal_gold_tunic', name: 'Royal Gold Dynasty Tunic', category: 'outfit', rarity: 'Mythic', primaryHex: 0xd9a838, secondaryHex: 0xf8fafc, accentHex: 0xfde047, cssColor: '#eab308', unlockSource: 'starter', gender: 'unisex' },
  { id: 'outfit_shimla_coat', name: 'Shimla Heritage Coat', category: 'outfit', rarity: 'Rare', primaryHex: 0x991b1b, secondaryHex: 0x1e293b, accentHex: 0xf59e0b, cssColor: '#b91c1c', unlockSource: 'level', unlockLevel: 5, gender: 'unisex' },
  { id: 'outfit_snow_leopard', name: 'Manali Snow Leopard', category: 'outfit', rarity: 'Epic', primaryHex: 0xe2e8f0, secondaryHex: 0x475569, accentHex: 0x38bdf8, cssColor: '#cbd5e1', unlockSource: 'level', unlockLevel: 25, gender: 'unisex' },
  { id: 'outfit_rp_valkyrie_bloom', name: 'Radiant Valkyrie Set', category: 'outfit', rarity: 'Mythic', primaryHex: 0xf8fafc, secondaryHex: 0x18181b, accentHex: 0xfacc15, cssColor: '#facc15', unlockSource: 'pass', unlockLevel: 1, gender: 'female', linkedCreatureId: 'woman_solar_valkyrie', description: 'Ivory and 24K gold winged A19 starter set tailored for female operators.' },
  { id: 'outfit_rp_vanguard_warden', name: 'Vanguard Warden Set', category: 'outfit', rarity: 'Epic', primaryHex: 0xe2e8f0, secondaryHex: 0x0f172a, accentHex: 0xf59e0b, cssColor: '#f59e0b', unlockSource: 'pass', unlockLevel: 1, gender: 'male', linkedCreatureId: 'man_white_tactical', description: 'Armored ivory-charcoal ridge coat crafted for male operators.' },
  { id: 'outfit_rp_winter_monarch', name: 'Frost Monarch Suit', category: 'outfit', rarity: 'Mythic', primaryHex: 0x0369a1, secondaryHex: 0xe0f2fe, accentHex: 0x38bdf8, cssColor: '#0ea5e9', unlockSource: 'pass', unlockLevel: 10, gender: 'male', linkedCreatureId: 'commando', description: 'Glacier-forged battle mantle with crystalline pauldrons.' },
  { id: 'outfit_rp_ridge_scout', name: 'Ridge Sentinel Kit', category: 'outfit', rarity: 'Rare', primaryHex: 0x1e293b, secondaryHex: 0x365314, accentHex: 0xf59e0b, cssColor: '#64748b', unlockSource: 'pass', unlockLevel: 20, gender: 'unisex', description: 'Free Royale Pass tactical field jacket built for every operator.' },
  { id: 'outfit_royal_shera', name: 'Kullu Royal Shera', category: 'outfit', rarity: 'Mythic', primaryHex: 0x7f1d1d, secondaryHex: 0x0f172a, accentHex: 0xfbbf24, cssColor: '#fbbf24', unlockSource: 'pass', unlockLevel: 30, gender: 'male', linkedCreatureId: 'kullu_shera', description: 'Ceremonial crimson-gold royal battle coat.' },
  { id: 'outfit_rp_bone_striker_f', name: 'Fearless Battlestriker Set', category: 'outfit', rarity: 'Mythic', primaryHex: 0x334155, secondaryHex: 0x09090b, accentHex: 0xf43f5e, cssColor: '#f43f5e', unlockSource: 'pass', unlockLevel: 40, gender: 'female', linkedCreatureId: 'woman_crimson_tactical', description: 'Slate-steel gothic combat dress with crimson tactical harness.' },
  { id: 'outfit_rp_bone_reaper_m', name: 'Bone Protocol Reaper Set', category: 'outfit', rarity: 'Mythic', primaryHex: 0xe7e5e4, secondaryHex: 0x09090b, accentHex: 0xdc2626, cssColor: '#dc2626', unlockSource: 'pass', unlockLevel: 40, gender: 'male', linkedCreatureId: 'man_red_fury', description: 'Obsidian exoskeleton layered with bleached bone armor plates.' },
  { id: 'outfit_rp_lotus_duelist_f', name: 'Crimson Lotus Duelist', category: 'outfit', rarity: 'Epic', primaryHex: 0x881337, secondaryHex: 0x111827, accentHex: 0xfda4af, cssColor: '#fb7185', unlockSource: 'pass', unlockLevel: 60, gender: 'female', linkedCreatureId: 'girl_pink_hoodie', description: 'Rose-gold silk-trim striker jacket and dark fitted harness.' },
  { id: 'outfit_rp_alpine_trench_m', name: 'Alpine Phantom Trench', category: 'outfit', rarity: 'Epic', primaryHex: 0x172554, secondaryHex: 0x0f172a, accentHex: 0x38bdf8, cssColor: '#38bdf8', unlockSource: 'pass', unlockLevel: 60, gender: 'male', linkedCreatureId: 'alpine_wolf', description: 'Midnight navy storm trench with glowing glacier trim.' },
  { id: 'outfit_rp_glacier_seraph_f', name: 'Glacier Seraph Set', category: 'outfit', rarity: 'Mythic', primaryHex: 0xbae6fd, secondaryHex: 0x1e3a8a, accentHex: 0xf472b6, cssColor: '#7dd3fc', unlockSource: 'pass', unlockLevel: 70, gender: 'female', linkedCreatureId: 'woman_neon_idol', description: 'Frost-blue ceremonial gown with lotus blossom crest.' },
  { id: 'outfit_rp_crimson_shark_m', name: 'Crimson Tide Raider', category: 'outfit', rarity: 'Mythic', primaryHex: 0xb91c1c, secondaryHex: 0xf8fafc, accentHex: 0xfbbf24, cssColor: '#ef4444', unlockSource: 'pass', unlockLevel: 70, gender: 'male', linkedCreatureId: 'boy_gold_biker', description: 'Crimson-white armored hooded combat rig.' },
  { id: 'outfit_rp_cyber_kunoichi', name: 'Neon Kunoichi Suit', category: 'outfit', rarity: 'Mythic', primaryHex: 0x86198f, secondaryHex: 0x111827, accentHex: 0x22d3ee, cssColor: '#d946ef', unlockSource: 'pass', unlockLevel: 80, gender: 'female', linkedCreatureId: 'cyber_pahadi', description: 'High-contrast magenta and cyan stealth shinobi suit.' },
  { id: 'outfit_rp_sovereign_empress_f', name: 'Sovereign Empress Set', category: 'outfit', rarity: 'Conqueror', primaryHex: 0xfef3c7, secondaryHex: 0x450a0a, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'pass', unlockLevel: 100, gender: 'female', linkedCreatureId: 'woman_pahadi_royal', description: 'Rank 100 alabaster, crimson velvet, and radiant 24K gold empress armor.' },
  { id: 'outfit_rp_sovereign_lord_m', name: 'Sovereign Emperor Set', category: 'outfit', rarity: 'Conqueror', primaryHex: 0x111827, secondaryHex: 0x7f1d1d, accentHex: 0xfde047, cssColor: '#eab308', unlockSource: 'pass', unlockLevel: 100, gender: 'male', linkedCreatureId: 'man_charcoal_suit', description: 'Rank 100 imperial obsidian and crimson regal battle suit.' },
  { id: 'outfit_spiti_phantom', name: 'Spiti Ice Phantom', category: 'outfit', rarity: 'Mythic', primaryHex: 0x0f172a, secondaryHex: 0x1e3a8a, accentHex: 0x22d3ee, cssColor: '#22d3ee', unlockSource: 'crate', gender: 'unisex' },
  { id: 'outfit_conqueror_gold', name: 'Pahadi Conqueror Suit', category: 'outfit', rarity: 'Conqueror', primaryHex: 0x18181b, secondaryHex: 0x78350f, accentHex: 0xfde047, cssColor: '#eab308', unlockSource: 'level', unlockLevel: 100, gender: 'unisex' },

  // 2. GUN SKINS
  { id: 'gun_factory', name: 'Standard Matte Steel', category: 'gun', rarity: 'Common', primaryHex: 0x27272a, secondaryHex: 0x18181b, accentHex: 0x64748b, cssColor: '#475569', unlockSource: 'starter', previewWeaponId: 'm416lite' },
  { id: 'gun_m416_glacier', name: 'Glacier Crystal M416', category: 'gun', rarity: 'Mythic', primaryHex: 0xbae6fd, secondaryHex: 0x0284c7, accentHex: 0x7dd3fc, cssColor: '#38bdf8', unlockSource: 'starter', previewWeaponId: 'm416lite', upgradable: true },
  { id: 'gun_arcane_gold', name: 'Arcane Sovereign SCAR-L', category: 'gun', rarity: 'Mythic', primaryHex: 0xfbbf24, secondaryHex: 0xa855f7, accentHex: 0x22d3ee, cssColor: '#f59e0b', unlockSource: 'starter', previewWeaponId: 'scarl', upgradable: true },
  { id: 'gun_verdant_akm', name: 'Verdant Sylvan AKM', category: 'gun', rarity: 'Mythic', primaryHex: 0xdbeafe, secondaryHex: 0x14532d, accentHex: 0x86efac, cssColor: '#4ade80', unlockSource: 'starter', previewWeaponId: 'akm47', upgradable: true },
  { id: 'gun_beas_cobalt', name: 'Beas River Cobalt DP-28', category: 'gun', rarity: 'Rare', primaryHex: 0x1d4ed8, secondaryHex: 0x0f172a, accentHex: 0x38bdf8, cssColor: '#2563eb', unlockSource: 'level', unlockLevel: 10, previewWeaponId: 'dp28' },
  { id: 'gun_glacier_frost', name: 'Rohtang Glacier M416', category: 'gun', rarity: 'Epic', primaryHex: 0xe0f2fe, secondaryHex: 0x0284c7, accentHex: 0x7dd3fc, cssColor: '#38bdf8', unlockSource: 'crate', previewWeaponId: 'm416lite', upgradable: true },
  { id: 'gun_kangra_gold', name: 'Kangra Pharaoh AWM', category: 'gun', rarity: 'Mythic', primaryHex: 0xd97706, secondaryHex: 0x18181b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'level', unlockLevel: 50, previewWeaponId: 'awm', upgradable: true },
  { id: 'gun_chamba_neon', name: 'Chamba Cyber Dragon UMP', category: 'gun', rarity: 'Mythic', primaryHex: 0x7c3aed, secondaryHex: 0x0f172a, accentHex: 0xf43f5e, cssColor: '#a855f7', unlockSource: 'spin', previewWeaponId: 'ump45', upgradable: true },
  { id: 'gun_rp_ump_bone', name: 'Bone Protocol UMP45', category: 'gun', rarity: 'Epic', primaryHex: 0xe7e5e4, secondaryHex: 0x18181b, accentHex: 0xa855f7, cssColor: '#c084fc', unlockSource: 'pass', unlockLevel: 10, previewWeaponId: 'ump45', upgradable: true, description: 'Sculpted bone-ivory chassis with violet plasma accents.' },
  { id: 'gun_rp_scarl_valkyrie', name: 'Radiant Bloom SCAR-L', category: 'gun', rarity: 'Epic', primaryHex: 0xfef3c7, secondaryHex: 0x3b0764, accentHex: 0xfacc15, cssColor: '#facc15', unlockSource: 'pass', unlockLevel: 25, previewWeaponId: 'scarl', description: 'Gilded pearl finish from the Radiant Valkyrie line.' },
  { id: 'gun_rp_crimson_byte', name: 'Crimson Viper AKM', category: 'gun', rarity: 'Mythic', primaryHex: 0xb91c1c, secondaryHex: 0x18181b, accentHex: 0xfacc15, cssColor: '#ef4444', unlockSource: 'pass', unlockLevel: 30, previewWeaponId: 'akm47', upgradable: true, description: 'Anodized crimson receiver with gilded tactical rails.' },
  { id: 'gun_rp_kar98_glacier', name: 'Kar98K Frost Sakura', category: 'gun', rarity: 'Mythic', primaryHex: 0xe0f2fe, secondaryHex: 0x0f172a, accentHex: 0xf43f5e, cssColor: '#38bdf8', unlockSource: 'pass', unlockLevel: 50, previewWeaponId: 'kar98k', upgradable: true, description: 'Rank 50 upgradeable bolt-action rifle with frost-cyan and crimson inlay.' },
  { id: 'gun_rp_m416_sovereign', name: 'M416 Himalayan Sovereign', category: 'gun', rarity: 'Conqueror', primaryHex: 0xd97706, secondaryHex: 0x450a0a, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'pass', unlockLevel: 90, previewWeaponId: 'm416lite', upgradable: true, description: 'Rank 90 forged 24K gold and imperial crimson rifle.' },
  { id: 'gun_rp_awm_obsidian', name: 'AWM Obsidian Crest', category: 'gun', rarity: 'Mythic', primaryHex: 0x18181b, secondaryHex: 0x78350f, accentHex: 0xfbbf24, cssColor: '#f59e0b', unlockSource: 'rp_shop', previewWeaponId: 'awm', upgradable: true },
  { id: 'gun_rp_beryl_fury', name: 'Beryl M762 Inferno', category: 'gun', rarity: 'Epic', primaryHex: 0x991b1b, secondaryHex: 0x1c1917, accentHex: 0xf97316, cssColor: '#f97316', unlockSource: 'crate', previewWeaponId: 'beryl_m762' },
  { id: 'gun_deodar_emperor', name: 'Himalayan Bloodwood M24', category: 'gun', rarity: 'Conqueror', primaryHex: 0x991b1b, secondaryHex: 0x451a03, accentHex: 0xfde047, cssColor: '#dc2626', unlockSource: 'level', unlockLevel: 90, previewWeaponId: 'm24', upgradable: true },

  // 3. BACKPACK SKINS
  { id: 'bag_ranger', name: 'Olive Field Pack', category: 'bag', rarity: 'Common', primaryHex: 0x365314, secondaryHex: 0x1e293b, accentHex: 0x84cc16, cssColor: '#4d7c0f', unlockSource: 'starter' },
  { id: 'bag_verdant_bloom', name: 'Verdant Bloom Pack', category: 'bag', rarity: 'Mythic', primaryHex: 0xd4b058, secondaryHex: 0x2b7a4b, accentHex: 0xf9a8d4, cssColor: '#4ade80', unlockSource: 'starter' },
  { id: 'bag_solang_alpine', name: 'Solang Alpine Rucksack', category: 'bag', rarity: 'Rare', primaryHex: 0x0369a1, secondaryHex: 0xe2e8f0, accentHex: 0x38bdf8, cssColor: '#0ea5e9', unlockSource: 'level', unlockLevel: 15 },
  { id: 'bag_rp_bone_pack', name: 'Bone Protocol Pack', category: 'bag', rarity: 'Epic', primaryHex: 0x18181b, secondaryHex: 0xe7e5e4, accentHex: 0xf43f5e, cssColor: '#f43f5e', unlockSource: 'pass', unlockLevel: 15 },
  { id: 'bag_rp_marble_crest', name: 'Marble Lion Backpack', category: 'bag', rarity: 'Mythic', primaryHex: 0xf1f5f9, secondaryHex: 0x1e3a8a, accentHex: 0xf59e0b, cssColor: '#60a5fa', unlockSource: 'pass', unlockLevel: 35 },
  { id: 'bag_kullu_weave', name: 'Kullu Heritage Pack', category: 'bag', rarity: 'Epic', primaryHex: 0xb91c1c, secondaryHex: 0x1e293b, accentHex: 0xfacc15, cssColor: '#ef4444', unlockSource: 'level', unlockLevel: 40 },
  { id: 'bag_rp_pharaoh', name: 'Pharaoh Wing Pack', category: 'bag', rarity: 'Mythic', primaryHex: 0xd97706, secondaryHex: 0x18181b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'pass', unlockLevel: 60 },
  { id: 'bag_obsidian_dragon', name: 'Obsidian Dragon Bag', category: 'bag', rarity: 'Mythic', primaryHex: 0x18181b, secondaryHex: 0x7f1d1d, accentHex: 0xf59e0b, cssColor: '#f59e0b', unlockSource: 'crate' },
  { id: 'bag_spiti_cyber', name: 'Spiti Neon Shell Bag', category: 'bag', rarity: 'Conqueror', primaryHex: 0x0f172a, secondaryHex: 0x4c1d95, accentHex: 0x22d3ee, cssColor: '#22d3ee', unlockSource: 'spin' },

  // 4. HELMET SKINS
  { id: 'helm_ranger', name: 'Standard Kevlar Helm', category: 'helmet', rarity: 'Common', primaryHex: 0x3f6212, secondaryHex: 0x1e293b, accentHex: 0x64748b, cssColor: '#4d7c0f', unlockSource: 'starter' },
  { id: 'helm_lv3_spetsnaz', name: 'Lv.3 Spetsnaz Visor Helm', category: 'helmet', rarity: 'Epic', primaryHex: 0x334155, secondaryHex: 0x0f172a, accentHex: 0x94a3b8, cssColor: '#475569', unlockSource: 'starter' },
  { id: 'helm_verdant_antler', name: 'Verdant Antler Crown Helm', category: 'helmet', rarity: 'Mythic', primaryHex: 0xd4b058, secondaryHex: 0x14532d, accentHex: 0x9bff4d, cssColor: '#4ade80', unlockSource: 'starter' },
  { id: 'helm_rp_valkyrie_crown', name: 'Valkyrie Winged Circlet', category: 'helmet', rarity: 'Mythic', primaryHex: 0xf8fafc, secondaryHex: 0x1e293b, accentHex: 0xfacc15, cssColor: '#facc15', unlockSource: 'pass', unlockLevel: 1, gender: 'female' },
  { id: 'helm_snow_visor', name: 'Kinnaur Frost Visor', category: 'helmet', rarity: 'Rare', primaryHex: 0xf1f5f9, secondaryHex: 0x334155, accentHex: 0x38bdf8, cssColor: '#e2e8f0', unlockSource: 'level', unlockLevel: 20 },
  { id: 'helm_glacier_crystal', name: 'Glacier Ice Spetsnaz', category: 'helmet', rarity: 'Mythic', primaryHex: 0x0284c7, secondaryHex: 0xe0f2fe, accentHex: 0x67e8f9, cssColor: '#38bdf8', unlockSource: 'crate' },
  { id: 'helm_rp_bone_mask', name: 'Bone Protocol Visor', category: 'helmet', rarity: 'Mythic', primaryHex: 0xe7e5e4, secondaryHex: 0x09090b, accentHex: 0xf43f5e, cssColor: '#f43f5e', unlockSource: 'pass', unlockLevel: 40 },
  { id: 'helm_flame_skull', name: 'Dharamshala Inferno', category: 'helmet', rarity: 'Epic', primaryHex: 0x18181b, secondaryHex: 0x991b1b, accentHex: 0xf97316, cssColor: '#f97316', unlockSource: 'level', unlockLevel: 60 },
  { id: 'helm_royal_spiti', name: 'Royal Golden Crown', category: 'helmet', rarity: 'Mythic', primaryHex: 0xd97706, secondaryHex: 0x27272a, accentHex: 0xfef08a, cssColor: '#fbbf24', unlockSource: 'pass', unlockLevel: 70 },
  { id: 'helm_rp_sovereign_helm', name: 'Sovereign Imperial Helm', category: 'helmet', rarity: 'Conqueror', primaryHex: 0xd97706, secondaryHex: 0x450a0a, accentHex: 0xfef08a, cssColor: '#fde047', unlockSource: 'pass', unlockLevel: 85 },
  { id: 'helm_conqueror', name: 'Conqueror Titanium', category: 'helmet', rarity: 'Conqueror', primaryHex: 0x0f172a, secondaryHex: 0x7c2d12, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'level', unlockLevel: 95 },

  // 5. CAP SKINS
  { id: 'cap_olive', name: 'Tactical Patrol Cap', category: 'cap', rarity: 'Common', primaryHex: 0x365314, secondaryHex: 0x1e293b, accentHex: 0xa3e635, cssColor: '#65a30d', unlockSource: 'starter' },
  { id: 'cap_ronin_hat', name: 'Woven Bamboo Ronin Hat', category: 'cap', rarity: 'Mythic', primaryHex: 0xc89b54, secondaryHex: 0x451a03, accentHex: 0xfde047, cssColor: '#d97706', unlockSource: 'starter' },
  { id: 'cap_pharaoh_nemes', name: 'Pharaoh Gilded Nemes', category: 'cap', rarity: 'Conqueror', primaryHex: 0xd9a838, secondaryHex: 0x1a2c6b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'starter' },
  { id: 'cap_kullu_topi', name: 'Himachali Kullu Topi', category: 'cap', rarity: 'Epic', primaryHex: 0xdc2626, secondaryHex: 0x1e293b, accentHex: 0xfacc15, cssColor: '#dc2626', unlockSource: 'level', unlockLevel: 2 },
  { id: 'cap_bushahr_royal', name: 'Kinnauri Green Topi', category: 'cap', rarity: 'Rare', primaryHex: 0x15803d, secondaryHex: 0x1e293b, accentHex: 0xfde047, cssColor: '#16a34a', unlockSource: 'level', unlockLevel: 12 },
  { id: 'cap_manali_beanie', name: 'Manali Wool Beanie', category: 'cap', rarity: 'Epic', primaryHex: 0x0284c7, secondaryHex: 0xf8fafc, accentHex: 0x38bdf8, cssColor: '#38bdf8', unlockSource: 'crate' },
  { id: 'cap_gold_beret', name: 'General Gold Beret', category: 'cap', rarity: 'Mythic', primaryHex: 0x7f1d1d, secondaryHex: 0xd97706, accentHex: 0xfef08a, cssColor: '#eab308', unlockSource: 'spin' },

  // 6. PANTS & BELT SKINS
  { id: 'pants_cargo', name: 'Character Signature Pants', category: 'pants', rarity: 'Common', primaryHex: 0x334155, secondaryHex: 0x451a03, accentHex: 0xd97706, cssColor: '#475569', unlockSource: 'starter' },
  { id: 'pants_snow_camo', name: 'Solang Snow Pants & White Belt', category: 'pants', rarity: 'Rare', primaryHex: 0xcbd5e1, secondaryHex: 0x1e293b, accentHex: 0x38bdf8, cssColor: '#94a3b8', unlockSource: 'level', unlockLevel: 18 },
  { id: 'pants_crimson_gold', name: 'Crimson Tactical & Gold Buckle', category: 'pants', rarity: 'Epic', primaryHex: 0x450a0a, secondaryHex: 0x78350f, accentHex: 0xfbbf24, cssColor: '#b91c1c', unlockSource: 'level', unlockLevel: 35 },
  { id: 'pants_obsidian_neon', name: 'Cyber Pahadi & Neon Belt', category: 'pants', rarity: 'Mythic', primaryHex: 0x0f172a, secondaryHex: 0x312e81, accentHex: 0x22d3ee, cssColor: '#06b6d4', unlockSource: 'crate' },
  { id: 'pants_conqueror_silk', name: 'Conqueror Armored Greaves', category: 'pants', rarity: 'Conqueror', primaryHex: 0x18181b, secondaryHex: 0x92400e, accentHex: 0xfde047, cssColor: '#facc15', unlockSource: 'level', unlockLevel: 80 },

  // 7. PARACHUTE SKINS
  { id: 'chute_snow_peak', name: 'Snow Peak Canopy', category: 'parachute', rarity: 'Epic', primaryHex: 0x1d4ed8, secondaryHex: 0xf8fafc, accentHex: 0x38bdf8, cssColor: '#2563eb', unlockSource: 'starter' },
  { id: 'chute_pine_forest', name: 'Pine Forest Canopy', category: 'parachute', rarity: 'Rare', primaryHex: 0x15803d, secondaryHex: 0xfacc15, accentHex: 0x4ade80, cssColor: '#16a34a', unlockSource: 'starter' },
  { id: 'chute_temple_view', name: 'Temple View Sunset', category: 'parachute', rarity: 'Epic', primaryHex: 0xea580c, secondaryHex: 0xfef08a, accentHex: 0xf97316, cssColor: '#ea580c', unlockSource: 'starter' },
  { id: 'chute_night_hills', name: 'Night Hills Aurora', category: 'parachute', rarity: 'Mythic', primaryHex: 0x4c1d95, secondaryHex: 0x1e1b4b, accentHex: 0x22d3ee, cssColor: '#7c3aed', unlockSource: 'starter' },
  { id: 'chute_amber', name: 'Himachal Sunset Canopy', category: 'parachute', rarity: 'Common', primaryHex: 0xf59e0b, secondaryHex: 0x1e293b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'starter' },
  { id: 'chute_glacier', name: 'Dhauladhar Ice Wing', category: 'parachute', rarity: 'Rare', primaryHex: 0x0284c7, secondaryHex: 0xf8fafc, accentHex: 0x38bdf8, cssColor: '#38bdf8', unlockSource: 'level', unlockLevel: 8 },
  { id: 'chute_kullu_tricolor', name: 'Kullu Patti Festival Chute', category: 'parachute', rarity: 'Epic', primaryHex: 0xdc2626, secondaryHex: 0xfacc15, accentHex: 0x16a34a, cssColor: '#ef4444', unlockSource: 'level', unlockLevel: 30 },
  { id: 'chute_phoenix', name: 'Shimla Crimson Phoenix', category: 'parachute', rarity: 'Mythic', primaryHex: 0x991b1b, secondaryHex: 0x18181b, accentHex: 0xf97316, cssColor: '#f97316', unlockSource: 'pass', unlockLevel: 20 },
  { id: 'chute_rp_sovereign', name: 'A19 Sovereign Canopy', category: 'parachute', rarity: 'Epic', primaryHex: 0x7f1d1d, secondaryHex: 0xfef3c7, accentHex: 0xfacc15, cssColor: '#facc15', unlockSource: 'pass', unlockLevel: 30 },
  { id: 'chute_galaxy', name: 'Spiti Starlight Canopy', category: 'parachute', rarity: 'Mythic', primaryHex: 0x4c1d95, secondaryHex: 0x0f172a, accentHex: 0x22d3ee, cssColor: '#a855f7', unlockSource: 'spin' },
  { id: 'chute_conqueror', name: 'Golden Eagle Conqueror', category: 'parachute', rarity: 'Conqueror', primaryHex: 0xd97706, secondaryHex: 0x0f172a, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'level', unlockLevel: 75 },

  // 8. DROP PLANE SKINS
  { id: 'plane_hercules', name: 'IAF C-130J Hercules', category: 'plane', rarity: 'Common', primaryHex: 0x3b4552, secondaryHex: 0x475569, accentHex: 0xd97706, cssColor: '#64748b', unlockSource: 'starter' },
  { id: 'plane_glacier_express', name: 'Rohtang Glacier Finish', category: 'plane', rarity: 'Mythic', primaryHex: 0x0284c7, secondaryHex: 0xe0f2fe, accentHex: 0x38bdf8, cssColor: '#38bdf8', unlockSource: 'pass', unlockLevel: 15 },
  { id: 'plane_pharaoh_gold', name: 'Royal Pharaoh Goldliner', category: 'plane', rarity: 'Conqueror', primaryHex: 0xd97706, secondaryHex: 0x18181b, accentHex: 0xfef08a, cssColor: '#f59e0b', unlockSource: 'pass', unlockLevel: 65 },
  { id: 'plane_rp_sovereign', name: 'A19 Imperial Goldliner', category: 'plane', rarity: 'Conqueror', primaryHex: 0x7f1d1d, secondaryHex: 0x18181b, accentHex: 0xfde047, cssColor: '#fde047', unlockSource: 'pass', unlockLevel: 75 },
  { id: 'plane_crimson_phoenix', name: 'Shimla Crimson Squadron', category: 'plane', rarity: 'Epic', primaryHex: 0x991b1b, secondaryHex: 0x18181b, accentHex: 0xf97316, cssColor: '#ef4444', unlockSource: 'crate' },
  { id: 'plane_cyber_aurora', name: 'Spiti Neon Stealth Liner', category: 'plane', rarity: 'Mythic', primaryHex: 0x312e81, secondaryHex: 0x09090b, accentHex: 0x22d3ee, cssColor: '#a855f7', unlockSource: 'spin' },

  // 9. THROWABLE SKINS
  { id: 'throw_frag_std', name: 'Standard Frag Grenade', category: 'throwable', rarity: 'Common', primaryHex: 0x4b5c43, secondaryHex: 0x1f2937, accentHex: 0xd6b84c, cssColor: '#4b5c43', unlockSource: 'starter' },
  { id: 'throw_golden_melody', name: 'Golden Melody Grenade', category: 'throwable', rarity: 'Epic', primaryHex: 0xf2c14e, secondaryHex: 0x78350f, accentHex: 0xffe066, cssColor: '#f59e0b', unlockSource: 'starter', description: 'Gilded winged frag grenade forged with a resonant solar core.' },
  { id: 'throw_glacier_smoke', name: 'Glacier Frost Smoke', category: 'throwable', rarity: 'Epic', primaryHex: 0x4cc9f0, secondaryHex: 0x0c4a6e, accentHex: 0xe0f7ff, cssColor: '#38bdf8', unlockSource: 'starter', description: 'Cryo-tinted tactical smoke canister with crystalline frost trim.' },
  { id: 'throw_phoenix_molly', name: 'Phoenix Ember Molotov', category: 'throwable', rarity: 'Mythic', primaryHex: 0xff6a1a, secondaryHex: 0x7c2d12, accentHex: 0xfde047, cssColor: '#f97316', unlockSource: 'starter', description: 'Incendiary amber flask crowned with an eternal flame wick.' },
];

export const MAX_LEVEL = 100;
export const ROYAL_PASS_COST = 720;
export const ROYAL_PASS_PLUS_COST = 1920;
export const RP_LEVEL_BUY_COST = 100;
export const RP_POINTS_PER_LEVEL = 100;
export const RP_ELITE_PLUS_BONUS_LEVELS = 25;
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
    vehicle: partial?.vehicle ?? DEFAULT_EQUIPPED_SKINS.vehicle,
    xsuit: partial?.xsuit ?? DEFAULT_EQUIPPED_SKINS.xsuit,
    plane: partial?.plane ?? DEFAULT_EQUIPPED_SKINS.plane,
    throwable: partial?.throwable ?? DEFAULT_EQUIPPED_SKINS.throwable,
  };
}

// =========================================================================
// ROYALE PASS A19 — 100-TIER FREE/ELITE TRACK, MISSIONS, SHOP & HELPERS
// =========================================================================
export type RewardKind =
  | 'skin'
  | 'vehicle_skin'
  | 'coins'
  | 'classic_coupon'
  | 'premium_coupon'
  | 'rp_card'
  | 'emote'
  | 'xp_card';

export interface RoyalePassRewardEntry {
  id: string;
  kind: RewardKind;
  label: string;
  rarity: SkinRarity;
  amount: number;
  skinId?: string;
  vehicleSkinId?: string;
  vehicleKind?: VehicleKind;
  emoteId?: EmoteId;
  gender?: SkinGender;
  isRebate?: boolean;
}

export interface RoyalePassTierRow {
  level: number;
  free: RoyalePassRewardEntry;
  eliteTop: RoyalePassRewardEntry;
  eliteBottom?: RoyalePassRewardEntry;
  isMilestone?: boolean;
  milestoneTag?: string;
}

export interface GrantedReward {
  id: string;
  kind: RewardKind;
  label: string;
  rarity: SkinRarity;
  amount: number;
  skinId?: string;
  vehicleSkinId?: string;
  vehicleKind?: VehicleKind;
  emoteId?: EmoteId;
  gender?: SkinGender;
  isDuplicate?: boolean;
  coinRefund?: number;
  source?: string;
}

export const RP_SEASON_INFO = {
  code: 'A19',
  title: 'HIMALAYAN SOVEREIGN',
  subtitle: 'Season A19 · Bone & Gold',
  daysLeft: 58,
  hoursLeft: 14,
  maxLevel: MAX_LEVEL,
  eliteCost: ROYAL_PASS_COST,
  elitePlusCost: ROYAL_PASS_PLUS_COST,
  elitePlusBonusLevels: RP_ELITE_PLUS_BONUS_LEVELS,
  totalCoinRebate: 1200,
} as const;

export const RP_RARITY_META: Record<
  SkinRarity,
  { hex: string; num: number; border: string; text: string; bgFrom: string; bgTo: string; glow: string }
> = {
  Common: {
    hex: '#94a3b8',
    num: 0x94a3b8,
    border: 'border-slate-500/70',
    text: 'text-slate-300',
    bgFrom: 'from-slate-800/80',
    bgTo: 'to-slate-950/95',
    glow: 'rgba(148,163,184,0.28)',
  },
  Rare: {
    hex: '#38bdf8',
    num: 0x38bdf8,
    border: 'border-sky-400/75',
    text: 'text-sky-300',
    bgFrom: 'from-sky-900/70',
    bgTo: 'to-slate-950/95',
    glow: 'rgba(56,189,248,0.34)',
  },
  Epic: {
    hex: '#c084fc',
    num: 0xc084fc,
    border: 'border-purple-400/80',
    text: 'text-purple-300',
    bgFrom: 'from-purple-900/75',
    bgTo: 'to-slate-950/95',
    glow: 'rgba(192,132,252,0.4)',
  },
  Mythic: {
    hex: '#fb7185',
    num: 0xfb7185,
    border: 'border-rose-400/90',
    text: 'text-rose-300',
    bgFrom: 'from-rose-900/80',
    bgTo: 'to-slate-950/95',
    glow: 'rgba(244,63,94,0.48)',
  },
  Conqueror: {
    hex: '#facc15',
    num: 0xfacc15,
    border: 'border-amber-300/95',
    text: 'text-amber-300',
    bgFrom: 'from-amber-700/75',
    bgTo: 'to-stone-950/95',
    glow: 'rgba(250,204,21,0.52)',
  },
};

function skinEntry(id: string, skinId: string): RoyalePassRewardEntry {
  const s = ALL_SKIN_CATALOG.find((x) => x.id === skinId);
  return {
    id,
    kind: 'skin',
    label: s?.name ?? skinId,
    rarity: s?.rarity ?? 'Epic',
    amount: 1,
    skinId,
    gender: s?.gender,
  };
}

function vehEntry(id: string, vehicleSkinId: string, vehicleKind: VehicleKind): RoyalePassRewardEntry {
  const v = VEHICLE_SKIN_CATALOG.find((x) => x.id === vehicleSkinId);
  return {
    id,
    kind: 'vehicle_skin',
    label: v?.name ?? vehicleSkinId,
    rarity: v?.rarity ?? 'Mythic',
    amount: 1,
    vehicleSkinId,
    vehicleKind,
  };
}

function emoteEntry(id: string, emoteId: EmoteId): RoyalePassRewardEntry {
  const e = EMOTE_CATALOG.find((x) => x.id === emoteId);
  return {
    id,
    kind: 'emote',
    label: e?.name ?? emoteId,
    rarity: 'Epic',
    amount: 1,
    emoteId,
  };
}

function coinsEntry(id: string, amount: number, isRebate = false): RoyalePassRewardEntry {
  return {
    id,
    kind: 'coins',
    label: isRebate ? `${amount} Coins Rebate` : `${amount} Coins`,
    rarity: isRebate ? 'Mythic' : amount >= 200 ? 'Epic' : amount >= 100 ? 'Rare' : 'Common',
    amount,
    isRebate,
  };
}

function couponEntry(id: string, kind: 'classic_coupon' | 'premium_coupon', amount: number): RoyalePassRewardEntry {
  return {
    id,
    kind,
    label: kind === 'premium_coupon' ? 'Premium Crate Coupon' : 'Classic Crate Coupon',
    rarity: kind === 'premium_coupon' ? 'Epic' : 'Rare',
    amount,
  };
}

function cardEntry(id: string, kind: 'rp_card' | 'xp_card', amount: number): RoyalePassRewardEntry {
  return {
    id,
    kind,
    label: kind === 'rp_card' ? 'RP Point Card (100)' : '2x XP Boost Card',
    rarity: kind === 'rp_card' ? 'Rare' : 'Common',
    amount,
  };
}

function buildRoyalePassTiers(): RoyalePassTierRow[] {
  const rows: RoyalePassTierRow[] = [];
  for (let lv = 1; lv <= MAX_LEVEL; lv++) {
    // Default Free track cycle (always meaningful currencies & crate tickets)
    let free: RoyalePassRewardEntry =
      lv % 10 === 2
        ? coinsEntry(`f_${lv}`, 90)
        : lv % 10 === 4
        ? couponEntry(`f_${lv}`, 'classic_coupon', 1)
        : lv % 10 === 6
        ? cardEntry(`f_${lv}`, 'xp_card', 1)
        : lv % 10 === 8
        ? cardEntry(`f_${lv}`, 'rp_card', 1)
        : lv % 2 === 1
        ? coinsEntry(`f_${lv}`, 60)
        : coinsEntry(`f_${lv}`, 120);

    // Default Elite top & bottom (dual-tile BGMI structure + 20x 60 = 1200 Coins rebate!)
    const isRebateLv = lv % 10 === 3 || lv % 10 === 7;
    let eliteTop: RoyalePassRewardEntry = isRebateLv
      ? coinsEntry(`et_${lv}`, 60, true)
      : lv % 5 === 2
      ? couponEntry(`et_${lv}`, 'classic_coupon', 1)
      : lv % 5 === 4
      ? couponEntry(`et_${lv}`, 'premium_coupon', 1)
      : cardEntry(`et_${lv}`, 'rp_card', 1);

    let eliteBottom: RoyalePassRewardEntry | undefined =
      lv % 2 === 0 ? coinsEntry(`eb_${lv}`, 45) : undefined;

    let isMilestone = lv % 10 === 0;
    let milestoneTag: string | undefined;

    // Curated signature BGMI-style tiers (outfits for Girl & Man, guns, cars, planes, bags, helmets, X-Suits!)
    switch (lv) {
      case 1:
        free = couponEntry('f_1', 'classic_coupon', 1);
        eliteTop = skinEntry('et_1', 'outfit_rp_valkyrie_bloom');
        eliteBottom = skinEntry('eb_1', 'helm_rp_valkyrie_crown');
        break;
      case 2:
        free = coinsEntry('f_2', 150);
        eliteTop = cardEntry('et_2', 'rp_card', 1);
        eliteBottom = couponEntry('eb_2', 'classic_coupon', 2);
        break;
      case 3:
        free = cardEntry('f_3', 'rp_card', 1);
        eliteTop = coinsEntry('et_3', 60, true);
        eliteBottom = coinsEntry('eb_3', 100);
        break;
      case 5:
        free = coinsEntry('f_5', 140);
        eliteTop = skinEntry('et_5', 'outfit_rp_vanguard_warden');
        eliteBottom = couponEntry('eb_5', 'premium_coupon', 1);
        break;
      case 10:
        free = couponEntry('f_10', 'premium_coupon', 1);
        eliteTop = skinEntry('et_10', 'outfit_rp_winter_monarch');
        eliteBottom = skinEntry('eb_10', 'gun_rp_ump_bone');
        milestoneTag = 'Frost Monarch & UMP45';
        break;
      case 15:
        free = emoteEntry('f_15', 'wave');
        eliteTop = skinEntry('et_15', 'plane_glacier_express');
        eliteBottom = skinEntry('eb_15', 'bag_rp_bone_pack');
        break;
      case 20:
        free = skinEntry('f_20', 'outfit_rp_ridge_scout');
        eliteTop = vehEntry('et_20', 'veh_rp_thar_obsidian', 'thar');
        eliteBottom = skinEntry('eb_20', 'chute_phoenix');
        milestoneTag = 'Bone Protocol Thar';
        break;
      case 25:
        free = coinsEntry('f_25', 180);
        eliteTop = skinEntry('et_25', 'gun_rp_scarl_valkyrie');
        eliteBottom = emoteEntry('eb_25', 'fire_attitude');
        break;
      case 30:
        free = skinEntry('f_30', 'chute_rp_sovereign');
        eliteTop = skinEntry('et_30', 'outfit_royal_shera');
        eliteBottom = skinEntry('eb_30', 'gun_rp_crimson_byte');
        milestoneTag = 'Crimson Viper AKM';
        break;
      case 35:
        free = couponEntry('f_35', 'premium_coupon', 2);
        eliteTop = skinEntry('et_35', 'bag_rp_marble_crest');
        eliteBottom = skinEntry('eb_35', 'pants_crimson_gold');
        break;
      case 40:
        free = cardEntry('f_40', 'rp_card', 2);
        eliteTop = skinEntry('et_40', 'outfit_rp_bone_striker_f');
        eliteBottom = skinEntry('eb_40', 'outfit_rp_bone_reaper_m');
        milestoneTag = 'Girl & Man Dual Set';
        break;
      case 45:
        free = skinEntry('f_45', 'cap_kullu_topi');
        eliteTop = skinEntry('et_45', 'helm_rp_bone_mask');
        eliteBottom = emoteEntry('eb_45', 'blade_katana');
        break;
      case 50:
        free = couponEntry('f_50', 'premium_coupon', 2);
        eliteTop = skinEntry('et_50', 'gun_rp_kar98_glacier');
        eliteBottom = skinEntry('eb_50', 'xsuit_shimla_ignis');
        milestoneTag = 'Upgradeable Kar98K';
        break;
      case 55:
        free = coinsEntry('f_55', 220);
        eliteTop = vehEntry('et_55', 'veh_crimson_carbon', 'coupe_rb');
        eliteBottom = emoteEntry('eb_55', 'backflip_gun');
        break;
      case 60:
        free = skinEntry('f_60', 'bag_kullu_weave');
        eliteTop = skinEntry('et_60', 'outfit_rp_lotus_duelist_f');
        eliteBottom = skinEntry('eb_60', 'outfit_rp_alpine_trench_m');
        milestoneTag = 'Lotus & Alpine Sets';
        break;
      case 65:
        free = couponEntry('f_65', 'classic_coupon', 3);
        eliteTop = skinEntry('et_65', 'plane_pharaoh_gold');
        eliteBottom = skinEntry('eb_65', 'bag_rp_pharaoh');
        break;
      case 70:
        free = emoteEntry('f_70', 'disco_groove');
        eliteTop = skinEntry('et_70', 'outfit_rp_glacier_seraph_f');
        eliteBottom = skinEntry('eb_70', 'outfit_rp_crimson_shark_m');
        milestoneTag = 'Seraph & Raider Sets';
        break;
      case 75:
        free = coinsEntry('f_75', 260);
        eliteTop = vehEntry('et_75', 'veh_rp_uaz_sovereign', 'uaz_closed');
        eliteBottom = skinEntry('eb_75', 'plane_rp_sovereign');
        break;
      case 80:
        free = skinEntry('f_80', 'helm_royal_spiti');
        eliteTop = skinEntry('et_80', 'outfit_rp_cyber_kunoichi');
        eliteBottom = vehEntry('eb_80', 'veh_papaya_gt', 'coupe_rb');
        milestoneTag = 'Neon Kunoichi & GT';
        break;
      case 85:
        free = couponEntry('f_85', 'premium_coupon', 2);
        eliteTop = skinEntry('et_85', 'helm_rp_sovereign_helm');
        eliteBottom = emoteEntry('eb_85', 'frost_crown');
        break;
      case 90:
        free = coinsEntry('f_90', 320);
        eliteTop = skinEntry('et_90', 'gun_rp_m416_sovereign');
        eliteBottom = vehEntry('eb_90', 'veh_rp_coupe_valkyrie', 'coupe_rb');
        milestoneTag = 'Sovereign M416 & Coupe';
        break;
      case 95:
        free = couponEntry('f_95', 'premium_coupon', 3);
        eliteTop = emoteEntry('et_95', 'champion_mvp');
        eliteBottom = skinEntry('eb_95', 'xsuit_blood_raven');
        break;
      case 100:
        free = coinsEntry('f_100', 500);
        eliteTop = skinEntry('et_100', 'outfit_rp_sovereign_empress_f');
        eliteBottom = skinEntry('eb_100', 'outfit_rp_sovereign_lord_m');
        isMilestone = true;
        milestoneTag = 'Lv.100 Mythic Duo';
        break;
      default:
        break;
    }

    rows.push({ level: lv, free, eliteTop, eliteBottom, isMilestone, milestoneTag });
  }
  return rows;
}

export const ROYALE_PASS_TIERS: RoyalePassTierRow[] = buildRoyalePassTiers();

export interface RpMissionSpec {
  id: string;
  title: string;
  subtitle: string;
  category: 'daily' | 'weekly' | 'season';
  metric: 'checkin' | 'matches' | 'kills' | 'wins' | 'cratesOpened' | 'level';
  target: number;
  rpReward: number;
  coinReward: number;
  classicCoupons?: number;
  premiumCoupons?: number;
  rpCards?: number;
}

export const RP_MISSION_CATALOG: RpMissionSpec[] = [
  { id: 'rp_m_checkin', title: 'Daily Royale Check-In', subtitle: 'Report in for Season A19 duty', category: 'daily', metric: 'checkin', target: 1, rpReward: 100, coinReward: 160, classicCoupons: 1 },
  { id: 'rp_m_play1', title: 'Deploy into 1 Match', subtitle: 'Finish any Classic or TDM match', category: 'daily', metric: 'matches', target: 1, rpReward: 150, coinReward: 120, classicCoupons: 1 },
  { id: 'rp_m_crate1', title: 'Open 1 Supply Crate', subtitle: 'Use a coupon or coins in Crates', category: 'daily', metric: 'cratesOpened', target: 1, rpReward: 150, coinReward: 100, rpCards: 1 },
  { id: 'rp_m_kills3', title: 'Eliminate 3 Enemies', subtitle: 'Across any Classic or TDM mode', category: 'weekly', metric: 'kills', target: 3, rpReward: 200, coinReward: 150 },
  { id: 'rp_m_play5', title: 'Complete 5 Matches', subtitle: 'Squad up and drop into Himachal', category: 'weekly', metric: 'matches', target: 5, rpReward: 300, coinReward: 260, classicCoupons: 2 },
  { id: 'rp_m_kills15', title: 'Eliminate 15 Enemies', subtitle: 'Rack up eliminations this season', category: 'weekly', metric: 'kills', target: 15, rpReward: 400, coinReward: 320, premiumCoupons: 1 },
  { id: 'rp_m_win1', title: 'Claim 1 Victory', subtitle: 'Winner Winner Chicken Dinner', category: 'season', metric: 'wins', target: 1, rpReward: 350, coinReward: 360, premiumCoupons: 1 },
  { id: 'rp_m_level5', title: 'Reach Account Level 5', subtitle: 'Earn XP through active matches', category: 'season', metric: 'level', target: 5, rpReward: 350, coinReward: 280, rpCards: 2 },
];

export interface RpShopItemSpec {
  id: string;
  cost: number;
  reward: RoyalePassRewardEntry;
  repeatable?: boolean;
  tagline: string;
}

export const RP_SHOP_CATALOG: RpShopItemSpec[] = [
  { id: 'rps_classic_c', cost: 100, reward: couponEntry('rpsr_cc', 'classic_coupon', 1), repeatable: true, tagline: 'Discounted Classic Crate Ticket' },
  { id: 'rps_prem_c', cost: 240, reward: couponEntry('rpsr_pc', 'premium_coupon', 1), repeatable: true, tagline: 'Discounted Premium Crate Ticket' },
  { id: 'rps_card', cost: 90, reward: cardEntry('rpsr_rc', 'rp_card', 1), repeatable: true, tagline: 'Instant +100 RP Points (+1 Lv.)' },
  { id: 'rps_moto', cost: 520, reward: vehEntry('rpsr_moto', 'veh_rp_moto_inferno', 'motorcycle'), tagline: 'Glacier clearcoat motorcycle skin' },
  { id: 'rps_awm', cost: 680, reward: skinEntry('rpsr_awm', 'gun_rp_awm_obsidian'), tagline: 'Upgradeable obsidian-gold sniper' },
  { id: 'rps_beryl', cost: 480, reward: skinEntry('rpsr_beryl', 'gun_rp_beryl_fury'), tagline: 'Inferno anodized 7.62mm rifle' },
  { id: 'rps_valk', cost: 850, reward: skinEntry('rpsr_valk', 'outfit_rp_valkyrie_bloom'), tagline: 'Female ivory-gold Mythic set' },
  { id: 'rps_ward', cost: 640, reward: skinEntry('rpsr_ward', 'outfit_rp_vanguard_warden'), tagline: 'Male armored ivory-gold set' },
  { id: 'rps_cyber_gt', cost: 920, reward: vehEntry('rpsr_cgt', 'veh_cyber_violet', 'mirado'), tagline: 'Neon violet Mirado clearcoat' },
  { id: 'rps_pharaoh', cost: 1600, reward: skinEntry('rpsr_phr', 'xsuit_pharaoh'), tagline: '24K Golden Pharaoh X-Suit' },
];

export function getWorkshopUpgradeCost(
  kind: 'xsuit' | 'gun',
  currentLevel: number,
  isOwned: boolean
): number {
  const lv = Math.max(1, Math.min(5, Math.floor(currentLevel || 1)));
  if (!isOwned) return kind === 'xsuit' ? 680 : 420;
  return kind === 'xsuit' ? lv * 320 : lv * 220;
}

export function getRpMissionProgress(
  profile: Partial<PlayerProfile> | null | undefined,
  mission: RpMissionSpec
): number {
  if (!profile) return mission.metric === 'checkin' ? 1 : 0;
  switch (mission.metric) {
    case 'checkin':
      return 1;
    case 'matches':
      return Math.max(0, Math.floor(profile.matches ?? 0));
    case 'kills':
      return Math.max(0, Math.floor(profile.kills ?? 0));
    case 'wins':
      return Math.max(0, Math.floor(profile.wins ?? 0));
    case 'cratesOpened':
      return Math.max(0, Math.floor(profile.cratesOpened ?? 0));
    case 'level':
      return Math.max(1, Math.floor(profile.level ?? 1));
    default:
      return 0;
  }
}

export function computeRpLevel(profile?: Partial<PlayerProfile> | null): {
  rpLevel: number;
  rpPoints: number;
  rpIntoLevel: number;
  rpForNext: number;
} {
  const floorPts = Math.max(0, Math.floor((profile?.level ?? 1) - 1)) * RP_POINTS_PER_LEVEL;
  const rawPts = Math.max(floorPts, Math.floor(profile?.rpPoints ?? 0));
  const maxPts = (MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL;
  const clamped = Math.min(maxPts, rawPts);
  const rpLevel = Math.min(MAX_LEVEL, 1 + Math.floor(clamped / RP_POINTS_PER_LEVEL));
  const rpIntoLevel = rpLevel >= MAX_LEVEL ? RP_POINTS_PER_LEVEL : clamped % RP_POINTS_PER_LEVEL;
  return { rpLevel, rpPoints: clamped, rpIntoLevel, rpForNext: RP_POINTS_PER_LEVEL };
}

export function countClaimableRpRewards(profile?: Partial<PlayerProfile> | null): number {
  if (!profile) return 1;
  const { rpLevel } = computeRpLevel(profile);
  const claimedFree = new Set(profile.claimedFreeRpLevels ?? []);
  const claimedElite = new Set(profile.claimedEliteRpLevels ?? []);
  const hasElite = Boolean(profile.royalPassUnlocked);
  let count = 0;
  for (let lv = 1; lv <= rpLevel; lv++) {
    if (!claimedFree.has(lv)) count += 1;
    if (hasElite && !claimedElite.has(lv)) count += 1;
  }
  const claimedM = new Set(profile.claimedRpMissions ?? []);
  for (const m of RP_MISSION_CATALOG) {
    if (!claimedM.has(m.id) && getRpMissionProgress(profile, m) >= m.target) {
      count += 1;
    }
  }
  return count;
}

export function isFemaleCreature(creatureId?: CreatureId | string | null): boolean {
  if (!creatureId) return false;
  const spec = CREATURE_CATALOG.find((c) => c.id === creatureId);
  return Boolean(spec?.isFemale || spec?.gender === 'female' as unknown || spec?.gender === 'woman' || spec?.gender === 'girl');
}

export function getCompatibleCreatureForGender(
  current: CreatureId,
  target: SkinGender | undefined,
  linked?: CreatureId,
  lastMale?: CreatureId,
  lastFemale?: CreatureId
): CreatureId {
  if (!target || target === 'unisex') return current;
  const currentlyFemale = isFemaleCreature(current);
  if (target === 'female') {
    if (currentlyFemale) return current;
    if (lastFemale && isFemaleCreature(lastFemale)) return lastFemale;
    if (linked && isFemaleCreature(linked)) return linked;
    return 'woman_solar_valkyrie';
  }
  if (!currentlyFemale) return current;
  if (lastMale && !isFemaleCreature(lastMale)) return lastMale;
  if (linked && !isFemaleCreature(linked)) return linked;
  return 'commando';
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

// 4x4 km Himachal Map Scale + 14-Minute (840s) match across 4 shrinking zones
export const MAP_SIZE_KM = 4;
export const PLANE_DURATION_SEC = 44;
export const PLANE_JUMP_LOCK_SEC = 9;

export const ZONE_SCHEDULE_10MIN: ZoneStageConfig[] = [
  { stage: 1, startSec: 0, endSec: 240, startRadius: 345, endRadius: 178, dpsOutside: 1.8, label: 'Zone 1 / 4' },
  { stage: 2, startSec: 240, endSec: 480, startRadius: 178, endRadius: 108, dpsOutside: 4.5, label: 'Zone 2 / 4' },
  { stage: 3, startSec: 480, endSec: 690, startRadius: 108, endRadius: 50, dpsOutside: 9.5, label: 'Zone 3 / 4' },
  { stage: 4, startSec: 690, endSec: 840, startRadius: 50, endRadius: 12, dpsOutside: 20.0, label: 'Final Zone 4 / 4' },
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
  fromLevel?: number;
  fromDistrict?: HimachalDistrict;
  toId: string;
  roomCode: string;
  matchMode: MatchModeId;
  modeVariant?: GameModeVariant;
  partyId?: string;
  expiresAtMs?: number;
  createdAt: string;
}

export interface LobbyPartyMember {
  id: string;
  name: string;
  level: number;
  district: HimachalDistrict;
  skinId: string;
  creatureId: CreatureId;
  equippedSkins: EquippedSkins;
  xSuitLevels?: Record<string, number>;
  preferredWeapon: WeaponId;
  equippedPet: PetId;
  equippedPetVariant: PetVariantId;
  ready: boolean;
  followingLeader: boolean;
  activeEmote?: EmoteId | null;
}

export interface LobbyPartyState {
  partyId: string;
  roomCode: string;
  leaderId: string;
  mode: MatchModeId;
  modeVariant: GameModeVariant;
  dropZone: HimachalDistrict;
  members: LobbyPartyMember[];
}

export interface CrewMemberEntry {
  id: string;
  name: string;
  role: 'Leader' | 'Co-Leader' | 'Warrior';
  district: HimachalDistrict;
  level: number;
  kills: number;
}

export interface CrewInfo {
  id: string;
  name: string;
  tag: string;
  district: HimachalDistrict;
  emblemColor: string;
  motto: string;
  level: number;
  points: number;
  members: CrewMemberEntry[];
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
  royalPassPlus?: boolean;
  rpPoints?: number;
  claimedFreeRpLevels?: number[];
  claimedEliteRpLevels?: number[];
  claimedRpMissions?: string[];
  classicCrateCoupons?: number;
  premiumCrateCoupons?: number;
  rpPointCards?: number;
  xpCards?: number;
  cratesOpened?: number;
  lastMaleCreatureId?: CreatureId;
  lastFemaleCreatureId?: CreatureId;
  unlockedSkins: string[];
  equippedSkins: EquippedSkins;
  ownedSkins: string[];
  equippedSkin: string;
  creatureId: CreatureId;
  preferredWeapon: WeaponId;
  equippedAttachments?: EquippedAttachments;
  equippedVehicleSkins?: Record<string, string>;
  equippedPet: PetId;
  equippedPetVariant: PetVariantId;
  equippedEmotes?: EmoteId[];
  xSuitLevels?: Record<string, number>;
  weaponLabLevels?: Record<string, number>;
  crew?: CrewInfo | null;
  faceDataUrl?: string;
  wins: number;
  kills: number;
  matches: number;
  rankPoints?: number;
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
  vestLevel?: number;
  helmetLevel?: number;
  helmetHp?: number;
  alive: boolean;
  knocked: boolean;
  bleedHp: number;
  freefalling?: boolean;
  parachuting: boolean;
  inPlane: boolean;
  posture: PlayerPosture;
  inVehicleId: string | null;
  seatIndex?: number;
  weapon: WeaponId;
  peekLean: number;
  activeEmote?: EmoteId | null;
  kills: number;
  damageDealt?: number;
  recallable?: boolean;
  timesRecalled?: number;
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
  isRanked?: boolean;
  earlyExit?: boolean;
  eliminated?: boolean;
  rankDelta?: number;
}

export interface VehicleState {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  driverId: string | null;
  hp: number;
  maxHp: number;
  fuel: number;
  engineOn: boolean;
  headlightsOn: boolean;
  braking: boolean;
  tyres: boolean[];
  passengers: Array<string | null>;
  skinId?: string;
}

export type LootKind =
  | WeaponId
  | AttachmentId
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
  | 'molotov'
  | 'bag1'
  | 'bag2'
  | 'bag3'
  | 'jerrycan'
  | 'repairkit'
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
  knocked?: boolean;
  timestamp: number;
}

export interface RoomSnapshot {
  roomId: string;
  mapName: 'Himachal Pradesh';
  mode: MatchModeId;
  modeVariant?: GameModeVariant;
  tdmBlueScore?: number;
  tdmRedScore?: number;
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
  jumpLeaderIds?: Record<string, string>;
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
  weather?: import('./weather.ts').LiveWeatherState;
  winnerId: string | null;
  winnerName: string | null;
  mvpName?: string | null;
  mvpKills?: number;
  mvpDamage?: number;
  winningTeam?: MatchWinnerMember[];
  medals?: string[];
  phaseEndsAtMs?: number;
  syncWaitingForParty?: boolean;
  recallWindowOpen?: boolean;
  recallTowers?: RecallTowerState[];
  deadTeammates?: Array<{ id: string; name: string; teamId: string; recallable: boolean }>;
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

export type VoiceSignalKind = 'offer' | 'answer' | 'ice' | 'join' | 'leave';

export interface VoiceSignalMessage {
  type: 'voice:signal';
  scope: 'lobby' | 'match';
  channel: 'all' | 'team';
  fromId: string;
  fromName?: string;
  toId?: string;
  teamId?: string;
  signalKind: VoiceSignalKind;
  sdp?: { type: 'offer' | 'answer'; sdp?: string };
  candidate?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}
