export type HimachalDistrict =
  | 'Shimla'
  | 'Manali'
  | 'Kangra'
  | 'Hamirpur'
  | 'Una'
  | 'Sujanpur';

export type AuthProvider = 'guest' | 'google' | 'facebook';

export type QualityTier = 'lite' | 'balanced' | 'hd';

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
    description: '4 players per squad battling 24 rival 4-man squads across Himachal (100P).',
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
  | 'awm';

export type CreatureId =
  | 'commando'
  | 'yeti'
  | 'kullu_shera'
  | 'cyber_pahadi'
  | 'alpine_wolf';

export interface CreatureSpec {
  id: CreatureId;
  name: string;
  tagline: string;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  cssAccent: string;
}

export const CREATURE_CATALOG: CreatureSpec[] = [
  {
    id: 'commando',
    name: 'Himachal Commando',
    tagline: 'Mountain infantry specialist with tactical vest & olive armor.',
    primaryHex: 0x3f6212,
    secondaryHex: 0x1e293b,
    accentHex: 0x4d7c0f,
    cssAccent: '#65a30d',
  },
  {
    id: 'yeti',
    name: 'Manali Snow Yeti',
    tagline: 'Broad-shouldered Himalayan frost guardian with snow fur armor.',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x94a3b8,
    accentHex: 0x38bdf8,
    cssAccent: '#38bdf8',
  },
  {
    id: 'kullu_shera',
    name: 'Kullu Shera',
    tagline: 'Warrior wearing traditional Kullu patti weave & crimson cloak.',
    primaryHex: 0x991b1b,
    secondaryHex: 0x1e293b,
    accentHex: 0xdc2626,
    cssAccent: '#ef4444',
  },
  {
    id: 'cyber_pahadi',
    name: 'Cyber Pahadi',
    tagline: 'Neon-visored high-altitude recon operative.',
    primaryHex: 0x0f172a,
    secondaryHex: 0x334155,
    accentHex: 0xf59e0b,
    cssAccent: '#f59e0b',
  },
  {
    id: 'alpine_wolf',
    name: 'Kangra Alpine Wolf',
    tagline: 'Obsidian & bronze fort stalker built for ambush raids.',
    primaryHex: 0x27272a,
    secondaryHex: 0x3f3f46,
    accentHex: 0xd97706,
    cssAccent: '#d97706',
  },
];

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'AR' | 'SMG' | 'LMG' | 'Shotgun' | 'Sniper';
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
};

export const ALL_WEAPON_IDS: WeaponId[] = [
  'akm47',
  'm416lite',
  'scarl',
  'ump45',
  'm249',
  's12k',
  'kar98k',
  'awm',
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
    name: 'Manali Solang',
    subtitle: 'Snowfall · Hadimba Temple & Peaks',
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
    id: 'Una',
    name: 'Una Foothills',
    subtitle: 'Steel Bridge, Jeeps & Supply Depot',
    x: 6,
    z: 184,
    elevationLabel: '369 m',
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

export interface ZoneStageConfig {
  stage: 1 | 2 | 3 | 4;
  startSec: number;
  endSec: number;
  startRadius: number;
  endRadius: number;
  dpsOutside: number;
  label: string;
}

// 10-Minute (600 second) match across 4 shrinking zones
export const ZONE_SCHEDULE_10MIN: ZoneStageConfig[] = [
  { stage: 1, startSec: 0, endSec: 150, startRadius: 265, endRadius: 175, dpsOutside: 2.2, label: 'Zone 1 / 4' },
  { stage: 2, startSec: 150, endSec: 300, startRadius: 175, endRadius: 108, dpsOutside: 5.5, label: 'Zone 2 / 4' },
  { stage: 3, startSec: 300, endSec: 450, startRadius: 108, endRadius: 52, dpsOutside: 10.5, label: 'Zone 3 / 4' },
  { stage: 4, startSec: 450, endSec: 600, startRadius: 52, endRadius: 14, dpsOutside: 18.0, label: 'Final Zone 4 / 4' },
];

export interface GameSettings {
  quality: QualityTier;
  fpsCap: 30 | 60;
  snowEnabled: boolean;
  shadowsEnabled: boolean;
  lookSensitivity: number; // 0.5 to 2.0
  scopeSensitivity: number; // 0.3 to 1.6
  peekEnabled: boolean;
  peekMode: 'toggle' | 'hold';
  autoOpenDoors: boolean;
  autoLoot: boolean;
  masterVolume: number; // 0 to 1
  voiceChannel: 'team' | 'all';
  micEnabled: boolean;
  voiceMuted: boolean;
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
};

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

export interface PlayerProfile {
  id: string;
  name: string;
  provider: AuthProvider;
  district: HimachalDistrict;
  coins: number;
  ownedSkins: string[];
  equippedSkin: string;
  creatureId: CreatureId;
  preferredWeapon: WeaponId;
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
  creatureId: CreatureId;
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
  inVehicleId: string | null;
  weapon: WeaponId;
  peekLean: number;
  kills: number;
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
  | 'armor'
  | 'helmet'
  | 'ammo'
  | 'frag'
  | 'smoke'
  | 'bag1'
  | 'bag2'
  | 'bag3'
  | 'scope4x'
  | 'comp'
  | 'extmag';

export interface LootNodeState {
  id: string;
  kind: LootKind;
  x: number;
  y?: number;
  z: number;
  claimed: boolean;
}

export interface DoorSyncState {
  id: string;
  open: boolean;
}

export interface RoomSnapshot {
  roomId: string;
  mode: MatchModeId;
  phase: 'active' | 'ended';
  aliveCount: number;
  totalCount: number;
  zoneStage: 1 | 2 | 3 | 4;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  nextZoneRadius: number;
  elapsedSec: number;
  remainingSec: number;
  actors: RemoteActorState[];
  vehicles: VehicleState[];
  doors: DoorSyncState[];
  winnerId: string | null;
  winnerName: string | null;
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
