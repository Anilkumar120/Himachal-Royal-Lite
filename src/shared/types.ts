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

export type FingerPreset = '3finger' | '4finger' | '5finger';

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

export type AmmoCaliber = '7.62mm' | '5.56mm' | '.45 ACP' | '12 Gauge' | '.300 Mag';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'AR' | 'SMG' | 'LMG' | 'Shotgun' | 'Sniper';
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
  parachute: 'chute_amber',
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

  // 7. PARACHUTE SKINS ("prasout skin")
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
  { id: 'rookie', name: 'Rookie Valley', minLevel: 1, maxLevel: 15, botAccuracy: 0.16, botReactionMs: 1200, botArmor: 20, badgeColor: '#38bdf8' },
  { id: 'veteran', name: 'Veteran Ridge', minLevel: 16, maxLevel: 35, botAccuracy: 0.24, botReactionMs: 920, botArmor: 40, badgeColor: '#10b981' },
  { id: 'ace', name: 'Ace Peaks', minLevel: 36, maxLevel: 65, botAccuracy: 0.33, botReactionMs: 720, botArmor: 65, badgeColor: '#f59e0b' },
  { id: 'conqueror', name: 'Conqueror Summit', minLevel: 66, maxLevel: 100, botAccuracy: 0.44, botReactionMs: 560, botArmor: 85, badgeColor: '#f43f5e' },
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

// 10-Minute (600 second) match across 4 shrinking zones
export const ZONE_SCHEDULE_10MIN: ZoneStageConfig[] = [
  { stage: 1, startSec: 0, endSec: 150, startRadius: 265, endRadius: 175, dpsOutside: 2.2, label: 'Zone 1 / 4' },
  { stage: 2, startSec: 150, endSec: 300, startRadius: 175, endRadius: 108, dpsOutside: 5.5, label: 'Zone 2 / 4' },
  { stage: 3, startSec: 300, endSec: 450, startRadius: 108, endRadius: 52, dpsOutside: 10.5, label: 'Zone 3 / 4' },
  { stage: 4, startSec: 450, endSec: 600, startRadius: 52, endRadius: 14, dpsOutside: 18.0, label: 'Final Zone 4 / 4' },
];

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
  | 'smoke';

export interface ControlLayoutItem {
  id: MobileControlId;
  label: string;
  xPct: number; // 0..100 from left
  yPct: number; // 0..100 from top
  scale: number; // 0.7..1.4
}

export const MOBILE_PRESET_LAYOUTS: Record<FingerPreset, Record<MobileControlId, ControlLayoutItem>> = {
  '3finger': {
    joystick: { id: 'joystick', label: 'Move', xPct: 14, yPct: 77, scale: 1.0 },
    fire_left: { id: 'fire_left', label: 'Fire (L)', xPct: 22, yPct: 24, scale: 1.15 },
    fire_right: { id: 'fire_right', label: 'Fire (R)', xPct: 84, yPct: 72, scale: 1.05 },
    scope: { id: 'scope', label: 'Scope', xPct: 86, yPct: 48, scale: 1.05 },
    peek_left: { id: 'peek_left', label: 'Peek-L', xPct: 72, yPct: 50, scale: 0.9 },
    peek_right: { id: 'peek_right', label: 'Peek-R', xPct: 79, yPct: 42, scale: 0.9 },
    crouch: { id: 'crouch', label: 'Crouch', xPct: 74, yPct: 76, scale: 0.95 },
    prone: { id: 'prone', label: 'Prone', xPct: 66, yPct: 83, scale: 0.9 },
    jump: { id: 'jump', label: 'Jump', xPct: 92, yPct: 58, scale: 0.95 },
    reload: { id: 'reload', label: 'Reload', xPct: 92, yPct: 82, scale: 0.9 },
    medkit: { id: 'medkit', label: 'Med', xPct: 8, yPct: 58, scale: 0.85 },
    frag: { id: 'frag', label: 'Frag', xPct: 8, yPct: 47, scale: 0.85 },
    smoke: { id: 'smoke', label: 'Smoke', xPct: 16, yPct: 52, scale: 0.85 },
  },
  '4finger': {
    joystick: { id: 'joystick', label: 'Move', xPct: 13, yPct: 77, scale: 1.0 },
    fire_left: { id: 'fire_left', label: 'Fire (L)', xPct: 24, yPct: 22, scale: 1.2 },
    fire_right: { id: 'fire_right', label: 'Fire (R)', xPct: 73, yPct: 78, scale: 0.85 },
    scope: { id: 'scope', label: 'Scope', xPct: 75, yPct: 24, scale: 1.2 },
    peek_left: { id: 'peek_left', label: 'Peek-L', xPct: 66, yPct: 35, scale: 0.95 },
    peek_right: { id: 'peek_right', label: 'Peek-R', xPct: 75, yPct: 41, scale: 0.95 },
    crouch: { id: 'crouch', label: 'Crouch', xPct: 84, yPct: 54, scale: 1.0 },
    prone: { id: 'prone', label: 'Prone', xPct: 77, yPct: 63, scale: 0.95 },
    jump: { id: 'jump', label: 'Jump', xPct: 92, yPct: 53, scale: 1.0 },
    reload: { id: 'reload', label: 'Reload', xPct: 91, yPct: 76, scale: 0.95 },
    medkit: { id: 'medkit', label: 'Med', xPct: 8, yPct: 56, scale: 0.85 },
    frag: { id: 'frag', label: 'Frag', xPct: 8, yPct: 44, scale: 0.85 },
    smoke: { id: 'smoke', label: 'Smoke', xPct: 16, yPct: 50, scale: 0.85 },
  },
  '5finger': {
    joystick: { id: 'joystick', label: 'Move', xPct: 13, yPct: 77, scale: 1.0 },
    fire_left: { id: 'fire_left', label: 'Fire (L)', xPct: 23, yPct: 21, scale: 1.2 },
    fire_right: { id: 'fire_right', label: 'Fire (R)', xPct: 67, yPct: 30, scale: 0.95 },
    scope: { id: 'scope', label: 'Scope', xPct: 78, yPct: 21, scale: 1.2 },
    peek_left: { id: 'peek_left', label: 'Peek-L', xPct: 63, yPct: 42, scale: 0.95 },
    peek_right: { id: 'peek_right', label: 'Peek-R', xPct: 72, yPct: 42, scale: 0.95 },
    crouch: { id: 'crouch', label: 'Crouch', xPct: 83, yPct: 48, scale: 1.0 },
    prone: { id: 'prone', label: 'Prone', xPct: 74, yPct: 58, scale: 0.95 },
    jump: { id: 'jump', label: 'Jump', xPct: 91, yPct: 48, scale: 1.0 },
    reload: { id: 'reload', label: 'Reload', xPct: 91, yPct: 73, scale: 0.95 },
    medkit: { id: 'medkit', label: 'Med', xPct: 8, yPct: 55, scale: 0.85 },
    frag: { id: 'frag', label: 'Frag', xPct: 8, yPct: 43, scale: 0.85 },
    smoke: { id: 'smoke', label: 'Smoke', xPct: 16, yPct: 48, scale: 0.85 },
  },
};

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
  controlMode: 'auto' | 'mobile' | 'desktop';
  fingerPreset: FingerPreset;
  mobileLayout: Record<MobileControlId, ControlLayoutItem>;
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
  | 'extmag'
  | 'death_box';

export interface DeathLootPayload {
  victimName: string;
  weapon: WeaponId;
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
