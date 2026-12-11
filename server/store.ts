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
  SPIN_UNIT_COST,
  VEHICLE_SKIN_CATALOG,
  VEHICLE_SPEC_MAP,
  computeLevelProgress,
  getLevelMilestoneReward,
  normalizeEquippedSkins,
  type AuthProvider,
  type CreatureId,
  type CrewInfo,
  type EmoteId,
  type EquippedSkins,
  type GameModeVariant,
  type HimachalDistrict,
  type LeaderboardEntry,
  type MatchModeId,
  type PetId,
  type PetVariantId,
  type PlayerProfile,
  type PlayerSearchEntry,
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
const STARTER_SKIN_IDS = ALL_SKIN_CATALOG.filter((s) => s.unlockSource === 'starter').map((s) => s.id);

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
  return 'snow_leopard';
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
  raw.unlockedSkins = Array.from(new Set([...STARTER_SKIN_IDS, ...(raw.unlockedSkins ?? [])]));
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
    coins: 500, // starter coins to explore crates & spin
    royalPassUnlocked: false,
    unlockedSkins: [...STARTER_SKIN_IDS],
    equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },
    ownedSkins: [...ALL_FREE_SKINS],
    equippedSkin: 'default',
    creatureId: 'commando',
    preferredWeapon: 'm416lite',
    equippedPet: 'snow_leopard',
    equippedPetVariant: 'snow',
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
    coins: 350,
    royalPassUnlocked: false,
    unlockedSkins: [...STARTER_SKIN_IDS],
    equippedSkins: { ...DEFAULT_EQUIPPED_SKINS },
    ownedSkins: [...ALL_FREE_SKINS],
    equippedSkin: 'default',
    creatureId: 'commando',
    preferredWeapon: 'm416lite',
    equippedPet: 'snow_leopard',
    equippedPetVariant: 'snow',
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
    user.creatureId = sanitizeCreature(updates.creatureId);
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
      if (vehSkin) {
        user.equippedSkins.vehicle = vehSkin.id;
      }
    }
  }
  if (updates.equippedVehicleSkins && typeof updates.equippedVehicleSkins === 'object') {
    const nextMap: Record<string, string> = { ...(user.equippedVehicleSkins ?? {}) };
    for (const [k, v] of Object.entries(updates.equippedVehicleSkins)) {
      if (VEHICLE_SPEC_MAP[k as VehicleKind] && VEHICLE_SKIN_CATALOG.some((s) => s.id === v)) {
        nextMap[k] = v;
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

  const map = kind === 'xsuit' ? (user.xSuitLevels ?? {}) : (user.weaponLabLevels ?? {});
  const curLv = Math.max(1, Math.min(5, Math.floor(map[itemId] ?? 1)));
  if (curLv >= 5) {
    return { ok: false, error: 'Already upgraded to Max Level 5!' };
  }
  const cost = curLv * 180;
  if (user.coins < cost) {
    return { ok: false, error: `Need ${cost} Coins for Lv.${curLv + 1} upgrade.` };
  }
  user.coins -= cost;
  if (!user.unlockedSkins.includes(itemId)) {
    user.unlockedSkins.push(itemId);
  }
  const nextLv = curLv + 1;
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

export function buyRoyalPass(
  userId: string
): { ok: true; user: PlayerProfile; unlockedItems: string[]; bonusCoins: number } | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);
  if (user.royalPassUnlocked) {
    return { ok: false, error: 'Royal Pass is already active on your account!' };
  }
  if (user.coins < ROYAL_PASS_COST) {
    return { ok: false, error: `Need ${ROYAL_PASS_COST} Coins to unlock Royal Pass.` };
  }
  user.coins -= ROYAL_PASS_COST;
  user.royalPassUnlocked = true;

  const unlockedItems: string[] = [];
  let bonusCoins = 0;
  for (let lv = 1; lv <= user.level; lv++) {
    const rew = getLevelMilestoneReward(lv);
    bonusCoins += rew.passBonusCoins;
    if (rew.passSkinId && !user.unlockedSkins.includes(rew.passSkinId)) {
      user.unlockedSkins.push(rew.passSkinId);
      unlockedItems.push(rew.passSkinId);
    }
  }
  // Instant Royal Pass welcome skin: Kullu Royal Shera or Phoenix Parachute
  if (!user.unlockedSkins.includes('chute_phoenix')) {
    user.unlockedSkins.push('chute_phoenix');
    unlockedItems.push('chute_phoenix');
  }
  user.coins += bonusCoins;
  saveStore();
  return { ok: true, user: toPublicProfile(user), unlockedItems, bonusCoins };
}

function pickWeightedCrateSkin(crateType: 'classic' | 'premium'): SkinItem {
  const pool = ALL_SKIN_CATALOG.filter((s) => s.unlockSource !== 'starter');
  const roll = Math.random();
  let targetRarity: SkinItem['rarity'][] = ['Rare', 'Common'];
  if (crateType === 'classic') {
    if (roll > 0.94) targetRarity = ['Mythic'];
    else if (roll > 0.68) targetRarity = ['Epic'];
    else targetRarity = ['Rare', 'Common'];
  } else {
    if (roll > 0.91) targetRarity = ['Conqueror', 'Mythic'];
    else if (roll > 0.45) targetRarity = ['Mythic', 'Epic'];
    else targetRarity = ['Epic', 'Rare'];
  }
  const filtered = pool.filter((s) => targetRarity.includes(s.rarity));
  const candidates = filtered.length > 0 ? filtered : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function openCrate(
  userId: string,
  crateType: 'classic' | 'premium'
):
  | { ok: true; user: PlayerProfile; item: SkinItem; isDuplicate: boolean; coinRefund: number }
  | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const cost = crateType === 'premium' ? PREMIUM_CRATE_COST : CLASSIC_CRATE_COST;
  if (user.coins < cost) {
    return { ok: false, error: `Need ${cost} Coins to open ${crateType} crate.` };
  }
  user.coins -= cost;

  const item = pickWeightedCrateSkin(crateType);
  const isDuplicate = user.unlockedSkins.includes(item.id);
  let coinRefund = 0;
  if (isDuplicate) {
    coinRefund = crateType === 'premium' ? 140 : 65;
    user.coins += coinRefund;
  } else {
    user.unlockedSkins.push(item.id);
  }
  saveStore();
  return { ok: true, user: toPublicProfile(user), item, isDuplicate, coinRefund };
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
  | { ok: true; user: PlayerProfile; spins: SpinSingleResult[]; totalCost: number }
  | { ok: false; error: string } {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return { ok: false, error: 'Account not found.' };
  hydrateStoredUser(user);

  const count = Math.max(1, Math.min(10, Math.floor(Number(requestedCount) || 1)));
  const totalCost = count * SPIN_UNIT_COST;
  if (user.coins < totalCost) {
    return { ok: false, error: `Need ${totalCost} Coins for ${count}x Spin.` };
  }
  user.coins -= totalCost;

  const spinSkins = ALL_SKIN_CATALOG.filter(
    (s) => s.unlockSource === 'spin' || s.unlockSource === 'crate' || s.rarity === 'Mythic' || s.rarity === 'Epic'
  );
  const spins: SpinSingleResult[] = [];

  for (let i = 0; i < count; i++) {
    const r = Math.random();
    if (r < 0.42) {
      // Skin spin reward
      const skin = spinSkins[Math.floor(Math.random() * spinSkins.length)];
      const isDuplicate = user.unlockedSkins.includes(skin.id);
      const coinsWon = isDuplicate ? 110 : 0;
      if (isDuplicate) {
        user.coins += coinsWon;
      } else {
        user.unlockedSkins.push(skin.id);
      }
      spins.push({
        kind: 'skin',
        label: skin.name,
        skin,
        coinsWon,
        isDuplicate,
      });
    } else {
      // Coin jackpot / pouch
      const coinRoll = Math.random();
      const coinsWon =
        coinRoll > 0.94 ? 450 : coinRoll > 0.78 ? 220 : coinRoll > 0.45 ? 120 : 60;
      user.coins += coinsWon;
      spins.push({
        kind: 'coins',
        label: `+${coinsWon} Coins Jackpot`,
        coinsWon,
        isDuplicate: false,
      });
    }
  }

  saveStore();
  return { ok: true, user: toPublicProfile(user), spins, totalCost };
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
}): { entry: LeaderboardEntry; user: PlayerProfile | null; progress: MatchProgressDelta } {
  const data = ensureStore();
  const kills = Math.max(0, Math.min(99, Math.floor(params.kills)));
  const placement = Math.max(1, Math.min(100, Math.floor(params.placement)));
  const isEarlyExit = Boolean(params.earlyExit);
  const isRanked = Boolean(params.isRanked);
  const inPlaneOrLater = Boolean(params.inPlaneOrLater);

  const matchScore = isEarlyExit
    ? 0
    : kills * 120 + (params.won ? 600 : Math.max(20, 260 - placement * 2));

  // Exact BGMI Ranked leave rule:
  // - Early exit BEFORE plane (warmup) or in Unranked/TDM -> 0 RP minus
  // - Early exit ON plane or after landing in Ranked -> -25 RP minus
  let rankDelta = 0;
  if (isEarlyExit) {
    rankDelta = isRanked && inPlaneOrLater ? -25 : 0;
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


