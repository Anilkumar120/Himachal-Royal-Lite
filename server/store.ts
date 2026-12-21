import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  ALL_SKIN_CATALOG,
  ALL_WEAPON_IDS,
  CLASSIC_CRATE_COST,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  DEFAULT_EQUIPPED_SKINS,
  EMOTE_CATALOG,
  HIMACHAL_DROP_ZONES,
  MAX_LEVEL,
  PET_CATALOG,
  PREMIUM_CRATE_COST,
  ROYAL_PASS_COST,
  ROYAL_PASS_PLUS_COST,
  ROYALE_PASS_TIERS,
  RP_ELITE_PLUS_BONUS_LEVELS,
  RP_LEVEL_BUY_COST,
  RP_MISSION_CATALOG,
  RP_POINTS_PER_LEVEL,
  RP_SHOP_CATALOG,
  SPIN_UNIT_COST,
  VEHICLE_SKIN_CATALOG,
  VEHICLE_SPEC_MAP,
  XSUIT_CATALOG,
  computeLevelProgress,
  computeRpLevel,
  getLevelMilestoneReward,
  getRpMissionProgress,
  getWorkshopUpgradeCost,
  isFemaleCreature,
  normalizeEquippedSkins,
  type AuthProvider,
  type CreatureId,
  type CrewInfo,
  type EmoteId,
  type EquippedSkins,
  type GameModeVariant,
  type GrantedReward,
  type HimachalDistrict,
  type LeaderboardEntry,
  type MatchModeId,
  type PetId,
  type PetVariantId,
  type PlayerProfile,
  type PlayerSearchEntry,
  type RoyalePassRewardEntry,
  type SkinCategory,
  type SkinItem,
  type SquadInviteItem,
  type VehicleKind,
  type WeaponId,
} from '../src/shared/types.ts';

const VALID_DISTRICTS: Set<HimachalDistrict> = new Set(
  HIMACHAL_DROP_ZONES.map((d) => d.id)
);

const VALID_CREATURES: Set<CreatureId> = new Set(CREATURE_CATALOG.map((c) => c.id));
const VALID_WEAPONS: Set<WeaponId> = new Set(ALL_WEAPON_IDS);
const ALL_FREE_SKINS = COSMETIC_CATALOG.map((c) => c.id);
const STARTER_VEHICLE_SKIN_IDS = VEHICLE_SKIN_CATALOG.filter((v) => v.unlockSource === 'starter').map((v) => v.id);
const STARTER_SKIN_IDS = [
  ...ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'starter').map((s) => s.id),
  ...STARTER_VEHICLE_SKIN_IDS,
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const SESSION_SECRET_PATH = path.join(DATA_DIR, '.session_secret');

interface StoredUser extends PlayerProfile {
  passwordHash?: string;
}

interface StoreData {
  users: Record<string, StoredUser>;
  leaderboard: LeaderboardEntry[];
  squadInvites?: SquadInviteItem[];
}

function loadOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SESSION_SECRET_PATH)) {
      const existing = fs.readFileSync(SESSION_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const fresh = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_PATH, fresh, { encoding: 'utf8', mode: 0o600 });
    return fresh;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

let storeCache: StoreData | null = null;

const VALID_PETS = new Set<PetId>(['none', ...PET_CATALOG.map((p) => p.id)]);
const VALID_EMOTES = new Set<EmoteId>(EMOTE_CATALOG.map((e) => e.id));

function sanitizePet(raw: unknown): PetId {
  if (typeof raw === 'string' && VALID_PETS.has(raw as PetId)) return raw as PetId;
  return 'bastet_cat';
}

function sanitizePetVariant(petId: PetId, raw: unknown): PetVariantId {
  if (petId === 'none') return 'default';
  const spec = PET_CATALOG.find((p) => p.id === petId);
  if (!spec) return 'default';
  if (typeof raw === 'string' && spec.variants.some((v) => v.id === raw)) {
    return raw as PetVariantId;
  }
  return spec.variants[0].id;
}

function toPublicProfile(u: StoredUser): PlayerProfile {
  const { passwordHash: _ignored, ...rest } = u;
  const prog = computeLevelProgress(rest.xp ?? 0);
  const rp = computeRpLevel({ ...rest, level: prog.level });
  const pet = sanitizePet(rest.equippedPet);
  return {
    ...rest,
    registered: Boolean(rest.registered),
    level: prog.level,
    xp: rest.xp ?? 0,
    xpIntoLevel: prog.xpIntoLevel,
    xpForNextLevel: prog.xpForNextLevel,
    coins: Math.max(0, Math.floor(rest.coins ?? 0)),
    royalPassUnlocked: Boolean(rest.royalPassUnlocked),
    royalPassPlus: Boolean(rest.royalPassPlus),
    rpPoints: rp.rpPoints,
    claimedFreeRpLevels: Array.isArray(rest.claimedFreeRpLevels) ? rest.claimedFreeRpLevels : [],
    claimedEliteRpLevels: Array.isArray(rest.claimedEliteRpLevels) ? rest.claimedEliteRpLevels : [],
    claimedRpMissions: Array.isArray(rest.claimedRpMissions) ? rest.claimedRpMissions : [],
    classicCrateCoupons: Math.max(0, Math.floor(rest.classicCrateCoupons ?? 0)),
    premiumCrateCoupons: Math.max(0, Math.floor(rest.premiumCrateCoupons ?? 0)),
    rpPointCards: Math.max(0, Math.floor(rest.rpPointCards ?? 0)),
    xpCards: Math.max(0, Math.floor(rest.xpCards ?? 0)),
    cratesOpened: Math.max(0, Math.floor(rest.cratesOpened ?? 0)),
    unlockedSkins: Array.from(new Set([...STARTER_SKIN_IDS, ...(rest.unlockedSkins ?? [])])),
    equippedSkins: normalizeEquippedSkins(rest.equippedSkins),
    equippedVehicleSkins: rest.equippedVehicleSkins ?? {},
    equippedEmotes:
      Array.isArray(rest.equippedEmotes) && rest.equippedEmotes.length > 0
        ? rest.equippedEmotes
        : EMOTE_CATALOG.map((e) => e.id),
    xSuitLevels: rest.xSuitLevels ?? {},
    weaponLabLevels: rest.weaponLabLevels ?? {},
    crew: rest.crew ?? null,
    equippedPet: pet,
    equippedPetVariant: sanitizePetVariant(pet, rest.equippedPetVariant),
    rankPoints: Math.max(0, Math.floor(rest.rankPoints ?? 1200)),
  };
}

function sanitizeLevelList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<number>();
  for (const v of raw) {
    const n = Math.floor(Number(v));
    if (Number.isFinite(n) && n >= 1 && n <= MAX_LEVEL) out.add(n);
  }
  return Array.from(out).sort((a, b) => a - b);
}

function hydrateStoredUser(raw: StoredUser): StoredUser {
  const prog = computeLevelProgress(raw.xp ?? 0);
  raw.registered = Boolean(raw.registered);
  raw.district = sanitizeDistrict(raw.district);
  raw.xp = Math.max(0, Math.floor(raw.xp ?? 0));
  raw.level = prog.level;
  raw.xpIntoLevel = prog.xpIntoLevel;
  raw.xpForNextLevel = prog.xpForNextLevel;
  raw.coins = Math.max(0, Math.floor(raw.coins ?? 0));
  raw.royalPassUnlocked = Boolean(raw.royalPassUnlocked);
  raw.royalPassPlus = Boolean(raw.royalPassPlus);
  const rp = computeRpLevel({ ...raw, level: prog.level });
  raw.rpPoints = rp.rpPoints;
  raw.claimedFreeRpLevels = sanitizeLevelList(raw.claimedFreeRpLevels);
  raw.claimedEliteRpLevels = sanitizeLevelList(raw.claimedEliteRpLevels);
  raw.claimedRpMissions = Array.isArray(raw.claimedRpMissions)
    ? Array.from(new Set(raw.claimedRpMissions.filter((m): m is string => typeof m === 'string')))
    : [];
  raw.classicCrateCoupons = Math.max(0, Math.floor(raw.classicCrateCoupons ?? 0));
  raw.premiumCrateCoupons = Math.max(0, Math.floor(raw.premiumCrateCoupons ?? 0));
  raw.rpPointCards = Math.max(0, Math.floor(raw.rpPointCards ?? 0));
  raw.xpCards = Math.max(0, Math.floor(raw.xpCards ?? 0));
  raw.cratesOpened = Math.max(0, Math.floor(raw.cratesOpened ?? 0));
  const legacyEquippedVehs = Object.values(raw.equippedVehicleSkins ?? {}).filter((id) =>
    VEHICLE_SKIN_CATALOG.some((v) => v.id === id)
  );
  raw.unlockedSkins = Array.from(
    new Set([...STARTER_SKIN_IDS, ...legacyEquippedVehs, ...(raw.unlockedSkins ?? [])])
  );
  raw.equippedSkins = normalizeEquippedSkins(raw.equippedSkins);
  raw.equippedVehicleSkins = raw.equippedVehicleSkins ?? {};
  raw.equippedEmotes =
    Array.isArray(raw.equippedEmotes) && raw.equippedEmotes.length > 0
      ? raw.equippedEmotes
      : EMOTE_CATALOG.map((e) => e.id);
  raw.xSuitLevels = raw.xSuitLevels ?? {};
  raw.weaponLabLevels = raw.weaponLabLevels ?? {};
  raw.crew = raw.crew ?? null;
  raw.ownedSkins = [...ALL_FREE_SKINS];
  if (!raw.creatureId) raw.creatureId = 'commando';
  if (!raw.preferredWeapon) raw.preferredWeapon = 'm416lite';
  if (!raw.equippedSkin) raw.equippedSkin = 'default';
  raw.equippedPet = sanitizePet(raw.equippedPet);
  raw.equippedPetVariant = sanitizePetVariant(raw.equippedPet, raw.equippedPetVariant);
  raw.rankPoints = Math.max(0, Math.floor(raw.rankPoints ?? 1200));
  return raw;
}

function ensureStore(): StoreData {
  if (storeCache) return storeCache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      const hydratedUsers: Record<string, StoredUser> = {};
      for (const [k, v] of Object.entries(parsed.users ?? {})) {
        if (v && typeof v === 'object') {
          hydratedUsers[k] = hydrateStoredUser(v as StoredUser);
        }
      }
      storeCache = {
        users: hydratedUsers,
        leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
        squadInvites: Array.isArray(parsed.squadInvites) ? parsed.squadInvites : [],
      };
      return storeCache;
    } catch {
      // Fall through to clean store
    }
  }
  storeCache = {
    users: {},
    leaderboard: [],
    squadInvites: [],
  };
  saveStore();
  return storeCache;
}

function saveStore(): void {
  if (!storeCache) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(storeCache, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'PahadiScout';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : 'PahadiScout';
}

export function sanitizeDistrict(raw: unknown): HimachalDistrict {
  if (raw === 'Dharamshala') return 'Kangra';
  if (raw === 'Sujanpur') return 'Hamirpur';
  if (typeof raw === 'string' && VALID_DISTRICTS.has(raw as HimachalDistrict)) {
    return raw as HimachalDistrict;
  }
  return 'Shimla';
}

export function sanitizeCreature(raw: unknown): CreatureId {
  if (typeof raw === 'string' && VALID_CREATURES.has(raw as CreatureId)) {
    return raw as CreatureId;
  }
  return 'commando';
}

export function sanitizeWeapon(raw: unknown): WeaponId {
  if (typeof raw === 'string' && VALID_WEAPONS.has(raw as WeaponId)) {
    return raw as WeaponId;
  }
  return 'm416lite';
}

export function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
    };
    return typeof parsed.uid === 'string' ? parsed.uid : null;
  } catch {
    return null;
  }
}

export function registerUser(params: {
  name: string;
  password: string;
  district: HimachalDistrict;
}): { ok: true; user: PlayerProfile } | { ok: false; error: string } {
  const data = ensureStore();
  const cleanName = sanitizeName(params.name);
  if (cleanName.length < 3) {
    return { ok: false, error: 'Callsign must be at least 3 characters (letters/numbers).' };
  }
  if (typeof params.password !== 'string' || params.password.length < 4 || params.password.length > 64) {
    return { ok: false, error: 'Password must be 4 to 64 characters.' };
  }
  const taken = Object.values(data.users).some(
    (u) => u.registered && u.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (taken) {
    return { ok: false, error: 'This callsign is already registered. Please sign in or pick another name.' };
  }

  const id = `reg_${crypto.randomUUID().slice(0, 14)}`;
  const prog = computeLevelProgress(0);
  const user: StoredUser = {
    id,
    name: cleanName,
    provider: 'guest',
    district: sanitizeDistrict(params.district),
    registered: true,
    level: prog.level,
    xp: 0,
    xpIntoLevel: prog.xpIntoLevel,
    xpForNextLevel: prog.xpForNextLevel,
    coins: 1200, // starter coins to explore Royale Pass, X-Suit Forge & crates
    royalPassUnlocked: false,
    royalPassPlus: false,
    rpPoints: 0,
    claimedFreeRpLevels: [],
    claimedEliteRpLevels: [],
    claimedRpMissions: [],
    classicCrateCoupons: 2,
    premiumCrateCoupons: 1,
    rpPointCards: 2,
    xpCards: 1,
    cratesOpened: 0,
    unlockedSkins: [...STARTER_SKIN_IDS],
    equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },
    equippedVehicleSkins: { coupe_rb: 'veh_azure_roadster' },
    ownedSkins: [...ALL_FREE_SKINS],
    equippedSkin: 'default',
    creatureId: 'commando',
    preferredWeapon: 'm416lite',
    equippedPet: 'bastet_cat',
    equippedPetVariant: 'default',
    wins: 0,
    kills: 0,
    matches: 0,
    rankPoints: 1200,
    passwordHash: hashPassword(params.password),
  };
  data.users[id] = user;
  saveStore();
  return { ok: true, user: toPublicProfile(user) };
}

export function loginUser(params: {
  name: string;
  password: string;
}): { ok: true; user: PlayerProfile } | { ok: false; error: string } {
  const data = ensureStore();
  const cleanName = sanitizeName(params.name);
  const found = Object.values(data.users).find(
    (u) => u.registered && u.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (!found || !verifyPassword(params.password, found.passwordHash)) {
    return { ok: false, error: 'Invalid callsign or password.' };
  }
  return { ok: true, user: toPublicProfile(found) };
}

export function createOrUpdateUser(params: {
  id: string;
  name: string;
  provider: AuthProvider;
  district: HimachalDistrict;
}): PlayerProfile {
  const data = ensureStore();
  const existing = data.users[params.id];
  if (existing) {
    existing.name = sanitizeName(params.name);
    existing.district = sanitizeDistrict(params.district);
    hydrateStoredUser(existing);
    saveStore();
    return toPublicProfile(existing);
  }
  const prog = computeLevelProgress(0);
  const profile: StoredUser = {
    id: params.id,
    name: sanitizeName(params.name),
    provider: params.provider,
    district: sanitizeDistrict(params.district),
    registered: params.provider !== 'guest',
    level: prog.level,
    xp: 0,
    xpIntoLevel: prog.xpIntoLevel,
    xpForNextLevel: prog.xpForNextLevel,
    coins: 1200,
    royalPassUnlocked: false,
    royalPassPlus: false,
    rpPoints: 0,
    claimedFreeRpLevels: [],
    claimedEliteRpLevels: [],
    claimedRpMissions: [],
    classicCrateCoupons: 2,
    premiumCrateCoupons: 1,
    rpPointCards: 2,
    xpCards: 1,
    cratesOpened: 0,
    unlockedSkins: [...STARTER_SKIN_IDS],
    equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },
    equippedVehicleSkins: { coupe_rb: 'veh_azure_roadster' },
    ownedSkins: [...ALL_FREE_SKINS],
    equippedSkin: 'default',
    creatureId: 'commando',
    preferredWeapon: 'm416lite',
    equippedPet: 'bastet_cat',
    equippedPetVariant: 'default',
    wins: 0,
    kills: 0,
    matches: 0,
    rankPoints: 1200,
  };
  data.users[params.id] = profile;
  saveStore();
  return toPublicProfile(profile);
}

export function getUserById(userId: string): PlayerProfile | null {
  const data = ensureStore();
  const found = data.users[userId];
  return found ? toPublicProfile(found) : null;
}

export function updateUserCustomization(
  userId: string,
  updates: {
    name?: string;
    skinId?: string;
    creatureId?: string;
    preferredWeapon?: string;
    equippedSkins?: Partial<EquippedSkins>;
    equippedVehicleSkins?: Record<string, string>;
    equippedEmotes?: EmoteId[];
    equippedPet?: string;
    equippedPetVariant?: string;
  }
): PlayerProfile | null {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return null;
  hydrateStoredUser(user);

  if (typeof updates.name === 'string') {
    const clean = sanitizeName(updates.name);
    const conflict = Object.values(data.users).some(
      (u) => u.id !== userId && u.registered && u.name.toLowerCase() === clean.toLowerCase()
    );
    if (!conflict && clean.length >= 3) {
      user.name = clean;
    }
  }

  if (updates.skinId && ALL_FREE_SKINS.includes(updates.skinId)) {
    user.equippedSkin = updates.skinId;
  }
  if (updates.creatureId) {
    const nextCreature = sanitizeCreature(updates.creatureId);
    user.creatureId = nextCreature;
    if (isFemaleCreature(nextCreature)) {
      user.lastFemaleCreatureId = nextCreature;
    } else {
      user.lastMaleCreatureId = nextCreature;
    }
  }
  if (updates.preferredWeapon) {
    user.preferredWeapon = sanitizeWeapon(updates.preferredWeapon);
  }
  if (typeof updates.equippedPet === 'string') {
    user.equippedPet = sanitizePet(updates.equippedPet);
    user.equippedPetVariant = sanitizePetVariant(user.equippedPet, updates.equippedPetVariant ?? user.equippedPetVariant);
  } else if (typeof updates.equippedPetVariant === 'string') {
    user.equippedPetVariant = sanitizePetVariant(user.equippedPet, updates.equippedPetVariant);
  }
  if (updates.equippedSkins && typeof updates.equippedSkins === 'object') {
    const categories: SkinCategory[] = [
      'xsuit',
      'outfit',
      'gun',
      'bag',
      'helmet',
      'cap',
      'pants',
      'parachute',
      'plane',
      'throwable',
    ];
    for (const cat of categories) {
      const candidateId = updates.equippedSkins[cat];
      if (typeof candidateId === 'string') {
        const item = ALL_SKIN_CATALOG.find((s) => s.id === candidateId && s.category === cat);
        if (item && (user.unlockedSkins.includes(candidateId) || item.unlockSource === 'starter')) {
          user.equippedSkins[cat] = item.id;
        }
      }
    }
    if (typeof updates.equippedSkins.vehicle === 'string') {
      const vehSkin = VEHICLE_SKIN_CATALOG.find((v) => v.id === updates.equippedSkins?.vehicle);
      if (vehSkin && (vehSkin.unlockSource === 'starter' || user.unlockedSkins.includes(vehSkin.id))) {
        user.equippedSkins.vehicle = vehSkin.id;
      }
    }
  }
  if (updates.equippedVehicleSkins && typeof updates.equippedVehicleSkins === 'object') {
    const nextMap: Record<string, string> = { ...(user.equippedVehicleSkins ?? {}) };
    for (const [k, v] of Object.entries(updates.equippedVehicleSkins)) {
      const spec = VEHICLE_SKIN_CATALOG.find((s) => s.id === v);
      const isOwned =
        spec &&
        (spec.unlockSource === 'starter' ||
          user.unlockedSkins.includes(spec.id) ||
          nextMap[k] === spec.id);
      if (VEHICLE_SPEC_MAP[k as VehicleKind] && isOwned) {
        nextMap[k] = v;
        if (k === 'uaz_closed') nextMap['uaz'] = v;
      }
    }
    user.equippedVehicleSkins = nextMap;
  }
  if (Array.isArray(updates.equippedEmotes)) {
    const cleanEmotes = updates.equippedEmotes.filter((e): e is EmoteId => VALID_EMOTES.has(e)).slice(0, 6);
    if (cleanEmotes.length > 0) {
      user.equippedEmotes = cleanEmotes;
    }
  }
  saveStore();
  return toPublicProfile(user);
}

export function upgradeWorkshopItem(
  userId: string,
  kind: 'xsuit' | 'gun',
  itemId: string
): { ok: true; user: PlayerProfile; newLevel: number; cost: number } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const validItem =
    kind === 'xsuit'
      ? XSUIT_CATALOG.some((x) => x.id === itemId && x.id !== 'xsuit_none')
      : ALL_SKIN_CATALOG.some((s) => s.id === itemId && s.category === 'gun' && s.id !== 'gun_factory');
  if (!validItem) {
    return { ok: false, error: 'Invalid workshop item.' };
  }

  const isOwned = user.unlockedSkins.includes(itemId);
  const map = kind === 'xsuit' ? (user.xSuitLevels ?? {}) : (user.weaponLabLevels ?? {});
  const curLv = Math.max(1, Math.min(5, Math.floor(map[itemId] ?? 1)));
  if (isOwned && curLv >= 5) {
    return { ok: false, error: 'Already upgraded to Max Level 5!' };
  }
  const cost = getWorkshopUpgradeCost(kind, curLv, isOwned);
  if (user.coins < cost) {
    return { ok: false, error: `Need ${cost} Coins for ${isOwned ? `Lv.${curLv + 1} upgrade` : 'forge unlock'}.` };
  }
  user.coins -= cost;
  if (!isOwned) {
    user.unlockedSkins.push(itemId);
  }
  const nextLv = isOwned ? curLv + 1 : 1;
  if (kind === 'xsuit') {
    user.xSuitLevels = { ...(user.xSuitLevels ?? {}), [itemId]: nextLv };
  } else {
    user.weaponLabLevels = { ...(user.weaponLabLevels ?? {}), [itemId]: nextLv };
  }
  saveStore();
  return { ok: true, user: toPublicProfile(user), newLevel: nextLv, cost };
}

export function manageCrew(
  userId: string,
  action: 'create' | 'join' | 'leave',
  payload?: { name?: string; tag?: string; district?: HimachalDistrict; emblemColor?: string; motto?: string; crewId?: string }
): { ok: true; user: PlayerProfile } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  if (action === 'leave') {
    user.crew = null;
    saveStore();
    return { ok: true, user: toPublicProfile(user) };
  }

  if (action === 'create') {
    const cleanName = String(payload?.name ?? 'Himachal Squad').trim().slice(0, 22) || 'Himachal Squad';
    const cleanTag = String(payload?.tag ?? 'HP').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'HP01';
    const crew: CrewInfo = {
      id: `crew_${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      tag: cleanTag,
      district: sanitizeDistrict(payload?.district ?? user.district),
      emblemColor: typeof payload?.emblemColor === 'string' ? payload.emblemColor : '#f59e0b',
      motto: String(payload?.motto ?? 'Victory Over the Peaks!').trim().slice(0, 48) || 'Victory Over the Peaks!',
      level: 1,
      points: 100 + user.kills * 10 + user.wins * 50,
      members: [
        {
          id: user.id,
          name: user.name,
          role: 'Leader',
          district: user.district,
          level: user.level,
          kills: user.kills,
        },
      ],
    };
    user.crew = crew;
    saveStore();
    return { ok: true, user: toPublicProfile(user) };
  }

  const presetMap: Record<string, Omit<CrewInfo, 'members'>> = {
    crew_shimla_phantoms: {
      id: 'crew_shimla_phantoms',
      name: 'Shimla Phantoms',
      tag: 'SHM',
      district: 'Shimla',
      emblemColor: '#38bdf8',
      motto: 'Silent Ridge Snipers · Mall Road',
      level: 8,
      points: 4820,
    },
    crew_manali_wolves: {
      id: 'crew_manali_wolves',
      name: 'Manali Snow Wolves',
      tag: 'MNL',
      district: 'Manali',
      emblemColor: '#f59e0b',
      motto: 'Solang Valley Conquerors',
      level: 9,
      points: 5340,
    },
    crew_kangra_knights: {
      id: 'crew_kangra_knights',
      name: 'Kangra Fort Knights',
      tag: 'KNG',
      district: 'Kangra',
      emblemColor: '#ef4444',
      motto: 'Hold the Fort · Push Together',
      level: 7,
      points: 4190,
    },
    crew_spiti_lords: {
      id: 'crew_spiti_lords',
      name: 'Spiti Frost Lords',
      tag: 'SPT',
      district: 'LahaulSpiti',
      emblemColor: '#a855f7',
      motto: 'Masters of 3,800m Altitude',
      level: 10,
      points: 6150,
    },
  };
  const base = presetMap[payload?.crewId ?? ''] ?? presetMap.crew_shimla_phantoms;
  user.crew = {
    ...base,
    members: [
      { id: 'npc_ldr', name: `${base.tag}_Commander`, role: 'Leader', district: base.district, level: 48, kills: 312 },
      { id: 'npc_co', name: `${base.tag}_Sniper`, role: 'Co-Leader', district: base.district, level: 39, kills: 215 },
      { id: user.id, name: user.name, role: 'Warrior', district: user.district, level: user.level, kills: user.kills },
    ],
  };
  saveStore();
  return { ok: true, user: toPublicProfile(user) };
}

function duplicateRefundForRarity(rarity: SkinItem['rarity']): number {
  switch (rarity) {
    case 'Conqueror':
      return 280;
    case 'Mythic':
      return 180;
    case 'Epic':
      return 110;
    case 'Rare':
      return 65;
    default:
      return 35;
  }
}

function grantRewardEntry(
  user: StoredUser,
  entry: RoyalePassRewardEntry,
  source: string
): GrantedReward {
  const amt = Math.max(1, Math.floor(entry.amount || 1));
  if (entry.kind === 'coins') {
    user.coins += amt;
    return { id: entry.id, kind: 'coins', label: entry.label, rarity: entry.rarity, amount: amt, source };
  }
  if (entry.kind === 'classic_coupon') {
    user.classicCrateCoupons = (user.classicCrateCoupons ?? 0) + amt;
    return { id: entry.id, kind: 'classic_coupon', label: entry.label, rarity: entry.rarity, amount: amt, source };
  }
  if (entry.kind === 'premium_coupon') {
    user.premiumCrateCoupons = (user.premiumCrateCoupons ?? 0) + amt;
    return { id: entry.id, kind: 'premium_coupon', label: entry.label, rarity: entry.rarity, amount: amt, source };
  }
  if (entry.kind === 'rp_card') {
    user.rpPointCards = (user.rpPointCards ?? 0) + amt;
    return { id: entry.id, kind: 'rp_card', label: entry.label, rarity: entry.rarity, amount: amt, source };
  }
  if (entry.kind === 'xp_card') {
    user.xpCards = (user.xpCards ?? 0) + amt;
    return { id: entry.id, kind: 'xp_card', label: entry.label, rarity: entry.rarity, amount: amt, source };
  }
  if (entry.kind === 'emote' && entry.emoteId) {
    const existing = user.equippedEmotes ?? [];
    if (!existing.includes(entry.emoteId) && existing.length < 6) {
      user.equippedEmotes = [...existing, entry.emoteId];
    }
    return {
      id: entry.id,
      kind: 'emote',
      label: entry.label,
      rarity: entry.rarity,
      amount: 1,
      emoteId: entry.emoteId,
      source,
    };
  }
  if (entry.kind === 'vehicle_skin' && entry.vehicleSkinId) {
    const spec = VEHICLE_SKIN_CATALOG.find((v) => v.id === entry.vehicleSkinId);
    const isDuplicate = user.unlockedSkins.includes(entry.vehicleSkinId);
    const coinRefund = isDuplicate ? duplicateRefundForRarity(spec?.rarity ?? entry.rarity) : 0;
    if (isDuplicate) {
      user.coins += coinRefund;
    } else {
      user.unlockedSkins.push(entry.vehicleSkinId);
    }
    return {
      id: entry.id,
      kind: 'vehicle_skin',
      label: spec?.name ?? entry.label,
      rarity: spec?.rarity ?? entry.rarity,
      amount: 1,
      vehicleSkinId: entry.vehicleSkinId,
      vehicleKind: entry.vehicleKind ?? spec?.preferredVehicleKind ?? 'thar',
      isDuplicate,
      coinRefund,
      source,
    };
  }
  const skin = ALL_SKIN_CATALOG.find((s) => s.id === entry.skinId);
  const skinId = skin?.id ?? entry.skinId ?? '';
  const isDuplicate = Boolean(skinId) && user.unlockedSkins.includes(skinId);
  const coinRefund = isDuplicate ? duplicateRefundForRarity(skin?.rarity ?? entry.rarity) : 0;
  if (isDuplicate) {
    user.coins += coinRefund;
  } else if (skinId) {
    user.unlockedSkins.push(skinId);
  }
  return {
    id: entry.id,
    kind: 'skin',
    label: skin?.name ?? entry.label,
    rarity: skin?.rarity ?? entry.rarity,
    amount: 1,
    skinId,
    gender: skin?.gender ?? entry.gender,
    isDuplicate,
    coinRefund,
    source,
  };
}

export function buyRoyalPass(
  userId: string,
  tier: 'elite' | 'elite_plus' = 'elite'
):
  | { ok: true; user: PlayerProfile; unlockedItems: string[]; bonusCoins: number; rewards: GrantedReward[]; tier: 'elite' | 'elite_plus' }
  | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);
  if (user.royalPassPlus) {
    return { ok: false, error: 'Elite Pass Plus is already active on your account!' };
  }
  if (tier === 'elite' && user.royalPassUnlocked) {
    return { ok: false, error: 'Elite Pass is already active! You can upgrade to Elite Pass Plus.' };
  }
  const cost =
    tier === 'elite'
      ? ROYAL_PASS_COST
      : user.royalPassUnlocked
      ? Math.max(0, ROYAL_PASS_PLUS_COST - ROYAL_PASS_COST)
      : ROYAL_PASS_PLUS_COST;
  if (user.coins < cost) {
    return { ok: false, error: `Need ${cost} Coins to activate ${tier === 'elite_plus' ? 'Elite Pass Plus' : 'Elite Pass'}.` };
  }
  user.coins -= cost;
  user.royalPassUnlocked = true;
  if (tier === 'elite_plus') {
    user.royalPassPlus = true;
    const curRp = computeRpLevel(user).rpPoints;
    const maxPts = (MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL;
    user.rpPoints = Math.min(maxPts, curRp + RP_ELITE_PLUS_BONUS_LEVELS * RP_POINTS_PER_LEVEL);
  }

  const rewards: GrantedReward[] = [];
  const claimedElite = new Set(user.claimedEliteRpLevels ?? []);
  const tier1 = ROYALE_PASS_TIERS[0];
  if (tier1 && !claimedElite.has(1)) {
    claimedElite.add(1);
    rewards.push(grantRewardEntry(user, tier1.eliteTop, 'Elite Pass Lv.1'));
    if (tier1.eliteBottom) {
      rewards.push(grantRewardEntry(user, tier1.eliteBottom, 'Elite Pass Lv.1'));
    }
    user.claimedEliteRpLevels = Array.from(claimedElite).sort((a, b) => a - b);
  }
  if (tier === 'elite_plus') {
    rewards.push(
      grantRewardEntry(
        user,
        { id: 'ep_bonus_pc', kind: 'premium_coupon', label: 'Premium Crate Coupon', rarity: 'Epic', amount: 2 },
        'Elite Pass Plus Bonus'
      )
    );
    rewards.push(
      grantRewardEntry(
        user,
        { id: 'ep_bonus_coins', kind: 'coins', label: '300 Bonus Coins', rarity: 'Mythic', amount: 300 },
        'Elite Pass Plus Bonus'
      )
    );
  } else if (rewards.length === 0) {
    rewards.push(
      grantRewardEntry(
        user,
        { id: 'e_bonus_pc', kind: 'premium_coupon', label: 'Premium Crate Coupon', rarity: 'Epic', amount: 1 },
        'Elite Pass Bonus'
      )
    );
  }

  const unlockedItems = rewards
    .map((r) => r.skinId ?? r.vehicleSkinId)
    .filter((id): id is string => Boolean(id));
  const bonusCoins = rewards.reduce((sum, r) => sum + (r.kind === 'coins' ? r.amount : 0) + (r.coinRefund ?? 0), 0);
  saveStore();
  return { ok: true, user: toPublicProfile(user), unlockedItems, bonusCoins, rewards, tier };
}

export function claimRoyalePassReward(
  userId: string,
  opts: { level?: number; track?: 'free' | 'elite'; claimAll?: boolean }
): { ok: true; user: PlayerProfile; rewards: GrantedReward[] } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const { rpLevel } = computeRpLevel(user);
  const claimedFree = new Set(user.claimedFreeRpLevels ?? []);
  const claimedElite = new Set(user.claimedEliteRpLevels ?? []);
  const rewards: GrantedReward[] = [];

  if (opts.claimAll) {
    for (let lv = 1; lv <= rpLevel; lv++) {
      const row = ROYALE_PASS_TIERS[lv - 1];
      if (!row) continue;
      if (!claimedFree.has(lv)) {
        claimedFree.add(lv);
        rewards.push(grantRewardEntry(user, row.free, `RP Lv.${lv} Free`));
      }
      if (user.royalPassUnlocked && !claimedElite.has(lv)) {
        claimedElite.add(lv);
        rewards.push(grantRewardEntry(user, row.eliteTop, `RP Lv.${lv} Elite`));
        if (row.eliteBottom) {
          rewards.push(grantRewardEntry(user, row.eliteBottom, `RP Lv.${lv} Elite`));
        }
      }
    }
    if (rewards.length === 0) {
      return { ok: false, error: 'No claimable Royale Pass rewards right now.' };
    }
  } else {
    const lv = Math.floor(Number(opts.level ?? 0));
    const track = opts.track === 'elite' ? 'elite' : 'free';
    if (!Number.isFinite(lv) || lv < 1 || lv > MAX_LEVEL) {
      return { ok: false, error: 'Invalid Royale Pass level.' };
    }
    if (lv > rpLevel) {
      return { ok: false, error: `Reach RP Lv.${lv} first to claim this reward.` };
    }
    const row = ROYALE_PASS_TIERS[lv - 1];
    if (!row) return { ok: false, error: 'Invalid Royale Pass tier.' };
    if (track === 'free') {
      if (claimedFree.has(lv)) return { ok: false, error: 'Already claimed.' };
      claimedFree.add(lv);
      rewards.push(grantRewardEntry(user, row.free, `RP Lv.${lv} Free`));
    } else {
      if (!user.royalPassUnlocked) {
        return { ok: false, error: 'Upgrade to Elite Pass to claim this reward.' };
      }
      if (claimedElite.has(lv)) return { ok: false, error: 'Already claimed.' };
      claimedElite.add(lv);
      rewards.push(grantRewardEntry(user, row.eliteTop, `RP Lv.${lv} Elite`));
      if (row.eliteBottom) {
        rewards.push(grantRewardEntry(user, row.eliteBottom, `RP Lv.${lv} Elite`));
      }
    }
  }

  user.claimedFreeRpLevels = Array.from(claimedFree).sort((a, b) => a - b);
  user.claimedEliteRpLevels = Array.from(claimedElite).sort((a, b) => a - b);
  saveStore();
  return { ok: true, user: toPublicProfile(user), rewards };
}

export function purchaseRoyalePassLevels(
  userId: string,
  requestedCount: number
): { ok: true; user: PlayerProfile; levelsAdded: number; cost: number } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const rp = computeRpLevel(user);
  const remaining = Math.max(0, MAX_LEVEL - rp.rpLevel);
  if (remaining <= 0) return { ok: false, error: 'You have already reached RP Lv.100!' };
  const count = Math.max(1, Math.min(remaining, Math.min(50, Math.floor(Number(requestedCount) || 1))));
  const cost = count * RP_LEVEL_BUY_COST;
  if (user.coins < cost) {
    return { ok: false, error: `Need ${cost} Coins to purchase ${count} RP level(s).` };
  }
  user.coins -= cost;
  const maxPts = (MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL;
  user.rpPoints = Math.min(maxPts, rp.rpPoints + count * RP_POINTS_PER_LEVEL);
  saveStore();
  return { ok: true, user: toPublicProfile(user), levelsAdded: count, cost };
}

export function redeemRpPointCard(
  userId: string,
  requestedCount = 1
): { ok: true; user: PlayerProfile; cardsUsed: number; rpAdded: number } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const owned = Math.max(0, Math.floor(user.rpPointCards ?? 0));
  if (owned <= 0) return { ok: false, error: 'No RP Point Cards in your bag.' };
  const rp = computeRpLevel(user);
  if (rp.rpLevel >= MAX_LEVEL) return { ok: false, error: 'Already at RP Lv.100!' };
  const maxNeeded = Math.ceil(((MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL - rp.rpPoints) / RP_POINTS_PER_LEVEL);
  const used = Math.max(1, Math.min(owned, maxNeeded, Math.floor(Number(requestedCount) || 1)));
  user.rpPointCards = owned - used;
  const rpAdded = used * RP_POINTS_PER_LEVEL;
  user.rpPoints = Math.min((MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL, rp.rpPoints + rpAdded);
  saveStore();
  return { ok: true, user: toPublicProfile(user), cardsUsed: used, rpAdded };
}

export function claimRpMission(
  userId: string,
  missionId: string
): { ok: true; user: PlayerProfile; rewards: GrantedReward[]; rpEarned: number } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const mission = RP_MISSION_CATALOG.find((m) => m.id === missionId);
  if (!mission) return { ok: false, error: 'Mission not found.' };
  const claimed = new Set(user.claimedRpMissions ?? []);
  if (claimed.has(mission.id)) return { ok: false, error: 'Mission already claimed.' };
  if (getRpMissionProgress(user, mission) < mission.target) {
    return { ok: false, error: 'Complete this mission objective first.' };
  }

  claimed.add(mission.id);
  user.claimedRpMissions = Array.from(claimed);
  const curRp = computeRpLevel(user).rpPoints;
  user.rpPoints = Math.min((MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL, curRp + mission.rpReward);

  const rewards: GrantedReward[] = [];
  if (mission.coinReward > 0) {
    rewards.push(
      grantRewardEntry(
        user,
        { id: `mc_${mission.id}`, kind: 'coins', label: `${mission.coinReward} Coins`, rarity: 'Rare', amount: mission.coinReward },
        'RP Mission'
      )
    );
  }
  if (mission.classicCoupons) {
    rewards.push(
      grantRewardEntry(
        user,
        { id: `mcc_${mission.id}`, kind: 'classic_coupon', label: 'Classic Crate Coupon', rarity: 'Rare', amount: mission.classicCoupons },
        'RP Mission'
      )
    );
  }
  if (mission.premiumCoupons) {
    rewards.push(
      grantRewardEntry(
        user,
        { id: `mpc_${mission.id}`, kind: 'premium_coupon', label: 'Premium Crate Coupon', rarity: 'Epic', amount: mission.premiumCoupons },
        'RP Mission'
      )
    );
  }
  if (mission.rpCards) {
    rewards.push(
      grantRewardEntry(
        user,
        { id: `mrc_${mission.id}`, kind: 'rp_card', label: 'RP Point Card (100)', rarity: 'Rare', amount: mission.rpCards },
        'RP Mission'
      )
    );
  }
  saveStore();
  return { ok: true, user: toPublicProfile(user), rewards, rpEarned: mission.rpReward };
}

export function redeemRpShopItem(
  userId: string,
  itemId: string
): { ok: true; user: PlayerProfile; reward: GrantedReward } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const item = RP_SHOP_CATALOG.find((x) => x.id === itemId);
  if (!item) return { ok: false, error: 'Shop item not found.' };
  const targetId = item.reward.skinId ?? item.reward.vehicleSkinId;
  if (!item.repeatable && targetId && user.unlockedSkins.includes(targetId)) {
    return { ok: false, error: 'You already own this item.' };
  }
  if (user.coins < item.cost) {
    return { ok: false, error: `Need ${item.cost} Coins to redeem this item.` };
  }
  user.coins -= item.cost;
  const reward = grantRewardEntry(user, item.reward, 'RP Redeem Shop');
  saveStore();
  return { ok: true, user: toPublicProfile(user), reward };
}

function pickWeightedCrateSkin(crateType: 'classic' | 'premium'): SkinItem {
  const pool = ALL_SKIN_CATALOG.filter((s) => s.unlockSource !== 'starter');
  const roll = Math.random();
  let targetRarity: SkinItem['rarity'][] = ['Rare', 'Common'];
  if (crateType === 'classic') {
    if (roll > 0.9) targetRarity = ['Mythic'];
    else if (roll > 0.62) targetRarity = ['Epic'];
    else targetRarity = ['Rare', 'Common'];
  } else {
    if (roll > 0.88) targetRarity = ['Conqueror', 'Mythic'];
    else if (roll > 0.4) targetRarity = ['Mythic', 'Epic'];
    else targetRarity = ['Epic', 'Rare'];
  }
  const filtered = pool.filter((s) => targetRarity.includes(s.rarity));
  const candidates = filtered.length > 0 ? filtered : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function openCrate(
  userId: string,
  crateType: 'classic' | 'premium',
  useCoupon = false,
  requestedCount = 1
):
  | {
      ok: true;
      user: PlayerProfile;
      item: SkinItem | null;
      rewards: GrantedReward[];
      isDuplicate: boolean;
      coinRefund: number;
      couponsUsed: number;
      coinsSpent: number;
    }
  | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const count = requestedCount === 10 ? 10 : 1;
  const unitCost = crateType === 'premium' ? PREMIUM_CRATE_COST : CLASSIC_CRATE_COST;
  const ownedCoupons =
    crateType === 'premium'
      ? Math.max(0, Math.floor(user.premiumCrateCoupons ?? 0))
      : Math.max(0, Math.floor(user.classicCrateCoupons ?? 0));
  const couponsUsed = useCoupon ? Math.min(count, ownedCoupons) : 0;
  const coinOpens = count - couponsUsed;
  const coinsSpent = coinOpens === 10 ? Math.round(unitCost * 9) : coinOpens * unitCost;
  if (user.coins < coinsSpent) {
    return {
      ok: false,
      error: `Need ${coinsSpent} Coins${couponsUsed > 0 ? ` (after ${couponsUsed} coupon)` : ''} to open ${count}x ${crateType} crate.`,
    };
  }
  if (crateType === 'premium') {
    user.premiumCrateCoupons = ownedCoupons - couponsUsed;
  } else {
    user.classicCrateCoupons = ownedCoupons - couponsUsed;
  }
  user.coins -= coinsSpent;
  user.cratesOpened = (user.cratesOpened ?? 0) + count;

  const vehPool = VEHICLE_SKIN_CATALOG.filter((v) => v.unlockSource !== 'starter');
  const rewards: GrantedReward[] = [];
  let firstSkin: SkinItem | null = null;

  for (let i = 0; i < count; i++) {
    const rollVeh = Math.random() < (crateType === 'premium' ? 0.2 : 0.14) && vehPool.length > 0;
    if (rollVeh) {
      const vs = vehPool[Math.floor(Math.random() * vehPool.length)];
      rewards.push(
        grantRewardEntry(
          user,
          {
            id: `crate_v_${Date.now()}_${i}`,
            kind: 'vehicle_skin',
            label: vs.name,
            rarity: vs.rarity,
            amount: 1,
            vehicleSkinId: vs.id,
            vehicleKind: vs.preferredVehicleKind ?? 'thar',
          },
          crateType === 'premium' ? 'Premium Crate' : 'Classic Crate'
        )
      );
    } else {
      const skin = pickWeightedCrateSkin(crateType);
      if (!firstSkin) firstSkin = skin;
      rewards.push(
        grantRewardEntry(
          user,
          {
            id: `crate_s_${Date.now()}_${i}`,
            kind: 'skin',
            label: skin.name,
            rarity: skin.rarity,
            amount: 1,
            skinId: skin.id,
            gender: skin.gender,
          },
          crateType === 'premium' ? 'Premium Crate' : 'Classic Crate'
        )
      );
    }
  }

  saveStore();
  const lead = rewards[0];
  return {
    ok: true,
    user: toPublicProfile(user),
    item: firstSkin,
    rewards,
    isDuplicate: Boolean(lead?.isDuplicate),
    coinRefund: rewards.reduce((s, r) => s + (r.coinRefund ?? 0), 0),
    couponsUsed,
    coinsSpent,
  };
}

export interface SpinSingleResult {
  kind: 'skin' | 'coins';
  label: string;
  skin?: SkinItem;
  coinsWon: number;
  isDuplicate: boolean;
}

export function spinLuckyWheel(
  userId: string,
  requestedCount: number
):
  | { ok: true; user: PlayerProfile; spins: SpinSingleResult[]; rewards: GrantedReward[]; totalCost: number }
  | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const count = Math.max(1, Math.min(10, Math.floor(Number(requestedCount) || 1)));
  const totalCost = count === 10 ? Math.round(count * SPIN_UNIT_COST * 0.9) : count * SPIN_UNIT_COST;
  if (user.coins < totalCost) {
    return { ok: false, error: `Need ${totalCost} Coins for ${count}x Spin.` };
  }
  user.coins -= totalCost;

  const spinSkins = ALL_SKIN_CATALOG.filter(
    (s) => s.unlockSource === 'spin' || s.unlockSource === 'crate' || s.rarity === 'Mythic' || s.rarity === 'Epic'
  );
  const vehPool = VEHICLE_SKIN_CATALOG.filter((v) => v.unlockSource === 'spin' || v.unlockSource === 'crate');
  const spins: SpinSingleResult[] = [];
  const rewards: GrantedReward[] = [];

  for (let i = 0; i < count; i++) {
    const r = Math.random();
    if (r < 0.1 && vehPool.length > 0) {
      const vs = vehPool[Math.floor(Math.random() * vehPool.length)];
      const granted = grantRewardEntry(
        user,
        {
          id: `sp_v_${Date.now()}_${i}`,
          kind: 'vehicle_skin',
          label: vs.name,
          rarity: vs.rarity,
          amount: 1,
          vehicleSkinId: vs.id,
          vehicleKind: vs.preferredVehicleKind ?? 'coupe_rb',
        },
        'Lucky Spin'
      );
      rewards.push(granted);
      spins.push({ kind: 'skin', label: vs.name, coinsWon: granted.coinRefund ?? 0, isDuplicate: Boolean(granted.isDuplicate) });
    } else if (r < 0.44) {
      const skin = spinSkins[Math.floor(Math.random() * spinSkins.length)];
      const granted = grantRewardEntry(
        user,
        {
          id: `sp_s_${Date.now()}_${i}`,
          kind: 'skin',
          label: skin.name,
          rarity: skin.rarity,
          amount: 1,
          skinId: skin.id,
          gender: skin.gender,
        },
        'Lucky Spin'
      );
      rewards.push(granted);
      spins.push({ kind: 'skin', label: skin.name, skin, coinsWon: granted.coinRefund ?? 0, isDuplicate: Boolean(granted.isDuplicate) });
    } else if (r < 0.62) {
      const isPrem = r > 0.56;
      const granted = grantRewardEntry(
        user,
        {
          id: `sp_c_${Date.now()}_${i}`,
          kind: isPrem ? 'premium_coupon' : 'classic_coupon',
          label: isPrem ? 'Premium Crate Coupon' : 'Classic Crate Coupon',
          rarity: isPrem ? 'Epic' : 'Rare',
          amount: 1,
        },
        'Lucky Spin'
      );
      rewards.push(granted);
      spins.push({ kind: 'coins', label: granted.label, coinsWon: 0, isDuplicate: false });
    } else {
      const coinRoll = Math.random();
      const coinsWon =
        coinRoll > 0.94 ? 450 : coinRoll > 0.78 ? 220 : coinRoll > 0.45 ? 120 : 60;
      const granted = grantRewardEntry(
        user,
        {
          id: `sp_j_${Date.now()}_${i}`,
          kind: 'coins',
          label: `+${coinsWon} Coins Jackpot`,
          rarity: coinsWon >= 400 ? 'Conqueror' : coinsWon >= 200 ? 'Epic' : 'Rare',
          amount: coinsWon,
        },
        'Lucky Spin'
      );
      rewards.push(granted);
      spins.push({ kind: 'coins', label: granted.label, coinsWon, isDuplicate: false });
    }
  }

  saveStore();
  return { ok: true, user: toPublicProfile(user), spins, rewards, totalCost };
}

export interface MatchProgressDelta {
  xpEarned: number;
  coinsEarned: number;
  previousLevel: number;
  newLevel: number;
  unlockedSkins: string[];
  rankDelta: number;
  newRankPoints: number;
}

export function recordMatchResult(params: {
  playerId: string;
  name: string;
  district: HimachalDistrict;
  provider: AuthProvider;
  kills: number;
  won: boolean;
  placement: number;
  isRanked?: boolean;
  earlyExit?: boolean;
  inPlaneOrLater?: boolean;
  eliminated?: boolean;
}): { entry: LeaderboardEntry; user: PlayerProfile | null; progress: MatchProgressDelta } {
  const data = ensureStore();
  const kills = Math.max(0, Math.min(99, Math.floor(params.kills)));
  const placement = Math.max(1, Math.min(100, Math.floor(params.placement)));
  const isEliminated = Boolean(params.eliminated);
  const isEarlyExit = Boolean(params.earlyExit) && !isEliminated;
  const isRanked = Boolean(params.isRanked);
  const inPlaneOrLater = Boolean(params.inPlaneOrLater);

  const matchScore = isEarlyExit
    ? 0
    : kills * 120 + (params.won ? 600 : Math.max(20, 260 - placement * 2));

  // Ranked leave rule:
  // - Early exit BEFORE plane (warmup) or in Unranked/TDM -> 0 RP minus
  // - Already eliminated (spectating dead teammate) -> normal placement/kill calculation, 0 quit penalty
  // - Living early exit ON plane or after landing in Ranked -> -25 RP minus
  let rankDelta = 0;
  if (isEarlyExit) {
    rankDelta = isRanked && inPlaneOrLater ? -25 : 0;
  } else if (isEliminated && isRanked) {
    rankDelta = Math.max(0, Math.round((28 - placement) * 0.45) + kills * 3);
  } else if (isRanked) {
    rankDelta = params.won
      ? 35 + Math.min(25, kills * 3)
      : Math.max(-18, Math.round((28 - placement) * 0.45) + kills * 3);
  }

  const xpEarned = isEarlyExit
    ? 0
    : Math.round(kills * 55 + (params.won ? 280 : Math.max(25, 160 - placement * 1.4)));
  let coinsEarned = isEarlyExit
    ? 0
    : Math.round(kills * 22 + (params.won ? 180 : Math.max(15, 95 - placement * 0.8)));

  const stored = data.users[params.playerId];
  let previousLevel = 1;
  let newLevel = 1;
  let newRankPoints = 1200;
  const newlyUnlocked: string[] = [];

  if (stored) {
    hydrateStoredUser(stored);
    previousLevel = stored.level;
    stored.matches += 1;
    stored.rankPoints = Math.max(0, (stored.rankPoints ?? 1200) + rankDelta);
    newRankPoints = stored.rankPoints;

    if (!isEarlyExit) {
      stored.kills += kills;
      if (params.won) stored.wins += 1;
      stored.xp += xpEarned;

      const prog = computeLevelProgress(stored.xp);
      stored.level = prog.level;
      stored.xpIntoLevel = prog.xpIntoLevel;
      stored.xpForNextLevel = prog.xpForNextLevel;
      newLevel = prog.level;

      for (let lv = previousLevel + 1; lv <= Math.min(MAX_LEVEL, newLevel); lv++) {
        const rew = getLevelMilestoneReward(lv);
        coinsEarned += rew.coins;
        if (rew.skinId && !stored.unlockedSkins.includes(rew.skinId)) {
          stored.unlockedSkins.push(rew.skinId);
          newlyUnlocked.push(rew.skinId);
        }
        if (stored.royalPassUnlocked) {
          coinsEarned += rew.passBonusCoins;
          if (rew.passSkinId && !stored.unlockedSkins.includes(rew.passSkinId)) {
            stored.unlockedSkins.push(rew.passSkinId);
            newlyUnlocked.push(rew.passSkinId);
          }
        }
      }
      stored.coins += coinsEarned;
      const rpGain = Math.round(
        45 + kills * 18 + (params.won ? 90 : Math.max(0, 40 - placement * 0.5))
      );
      const curRp = computeRpLevel(stored).rpPoints;
      stored.rpPoints = Math.min((MAX_LEVEL - 1) * RP_POINTS_PER_LEVEL, curRp + rpGain);
    } else {
      newLevel = stored.level;
    }
  }

  let entry = data.leaderboard.find((e) => e.playerId === params.playerId);
  if (entry) {
    entry.name = sanitizeName(params.name);
    entry.district = sanitizeDistrict(params.district);
    entry.level = newLevel;
    entry.score = Math.max(0, entry.score + matchScore + (rankDelta < 0 ? rankDelta : 0));
    if (!isEarlyExit) {
      entry.kills += kills;
      entry.wins += params.won ? 1 : 0;
    }
    entry.matches += 1;
    entry.updatedAt = new Date().toISOString();
  } else {
    entry = {
      id: `lb_${params.playerId}`,
      playerId: params.playerId,
      name: sanitizeName(params.name),
      district: sanitizeDistrict(params.district),
      provider: params.provider,
      level: newLevel,
      score: Math.max(0, matchScore),
      kills: isEarlyExit ? 0 : kills,
      wins: !isEarlyExit && params.won ? 1 : 0,
      matches: 1,
      updatedAt: new Date().toISOString(),
    };
    data.leaderboard.push(entry);
  }

  data.leaderboard.sort((a, b) => b.score - a.score);
  if (data.leaderboard.length > 250) {
    data.leaderboard = data.leaderboard.slice(0, 250);
  }
  saveStore();
  return {
    entry,
    user: stored ? toPublicProfile(stored) : null,
    progress: {
      xpEarned,
      coinsEarned,
      previousLevel,
      newLevel,
      unlockedSkins: newlyUnlocked,
      rankDelta,
      newRankPoints,
    },
  };
}

export function getLeaderboard(districtFilter?: string): LeaderboardEntry[] {
  const data = ensureStore();
  const sorted = [...data.leaderboard].sort((a, b) => b.score - a.score);
  if (districtFilter && districtFilter !== 'All' && VALID_DISTRICTS.has(districtFilter as HimachalDistrict)) {
    return sorted.filter((e) => e.district === districtFilter).slice(0, 50);
  }
  return sorted.slice(0, 50);
}

export function searchPlayers(rawQuery: string, excludeUserId?: string): PlayerSearchEntry[] {
  const data = ensureStore();
  const q = rawQuery.trim().toLowerCase();
  const results: PlayerSearchEntry[] = [];
  for (const u of Object.values(data.users)) {
    if (excludeUserId && u.id === excludeUserId) continue;
    const matchesQuery =
      !q ||
      u.id.toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      u.district.toLowerCase().includes(q);
    if (!matchesQuery) continue;
    const prog = computeLevelProgress(u.xp ?? 0);
    results.push({
      id: u.id,
      name: u.name,
      district: u.district,
      level: prog.level,
      wins: u.wins ?? 0,
      kills: u.kills ?? 0,
    });
  }
  results.sort((a, b) => b.level - a.level || b.wins - a.wins);
  return results.slice(0, 20);
}

export function createSquadInvite(params: {
  fromUser: PlayerProfile;
  toUserId: string;
  roomCode: string;
  matchMode: MatchModeId;
  modeVariant?: GameModeVariant;
  partyId?: string;
}): { ok: true; invite: SquadInviteItem } | { ok: false; error: string } {
  const data = ensureStore();
  const target = data.users[params.toUserId];
  if (!target) {
    return { ok: false, error: 'Player ID not found.' };
  }
  if (target.id === params.fromUser.id) {
    return { ok: false, error: 'Cannot invite yourself.' };
  }
  if (!data.squadInvites) data.squadInvites = [];
  const now = Date.now();
  data.squadInvites = data.squadInvites.filter((inv) => {
    if (typeof inv.expiresAtMs === 'number') return inv.expiresAtMs > now;
    const ts = Date.parse(inv.createdAt);
    return Number.isFinite(ts) && now - ts < 10_000;
  });
  const roomClean = params.roomCode.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 16) || 'HIMACHAL-1';
  // Replace any prior invite from same sender to target so countdown resets cleanly to 10s
  data.squadInvites = data.squadInvites.filter(
    (inv) => !(inv.fromId === params.fromUser.id && inv.toId === target.id)
  );
  const invite: SquadInviteItem = {
    id: `inv_${crypto.randomUUID().slice(0, 10)}`,
    fromId: params.fromUser.id,
    fromName: params.fromUser.name,
    fromLevel: params.fromUser.level,
    fromDistrict: params.fromUser.district,
    toId: target.id,
    roomCode: roomClean,
    matchMode: params.matchMode,
    modeVariant: params.modeVariant ?? 'classic',
    partyId: params.partyId,
    expiresAtMs: now + 10_000,
    createdAt: new Date(now).toISOString(),
  };
  data.squadInvites.unshift(invite);
  if (data.squadInvites.length > 200) {
    data.squadInvites = data.squadInvites.slice(0, 200);
  }
  saveStore();
  return { ok: true, invite };
}

export function listSquadInvitesForUser(userId: string): SquadInviteItem[] {
  const data = ensureStore();
  const now = Date.now();
  return (data.squadInvites ?? [])
    .filter((inv) => {
      if (inv.toId !== userId) return false;
      if (typeof inv.expiresAtMs === 'number') return inv.expiresAtMs > now;
      const ts = Date.parse(inv.createdAt);
      return Number.isFinite(ts) && now - ts < 10_000;
    })
    .slice(0, 15);
}

export function removeSquadInvite(userId: string, inviteId: string): SquadInviteItem | null {
  const data = ensureStore();
  if (!data.squadInvites) return null;
  const idx = data.squadInvites.findIndex((inv) => inv.id === inviteId && (inv.toId === userId || inv.fromId === userId));
  if (idx === -1) return null;
  const [removed] = data.squadInvites.splice(idx, 1);
  saveStore();
  return removed;
}


