import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  ALL_WEAPON_IDS,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  type AuthProvider,
  type CreatureId,
  type HimachalDistrict,
  type LeaderboardEntry,
  type PlayerProfile,
  type WeaponId,
} from '../src/shared/types.ts';

const VALID_DISTRICTS: Set<HimachalDistrict> = new Set([
  'Shimla',
  'Manali',
  'Kangra',
  'Hamirpur',
  'Una',
  'Sujanpur',
]);

const VALID_CREATURES: Set<CreatureId> = new Set(CREATURE_CATALOG.map((c) => c.id));
const VALID_WEAPONS: Set<WeaponId> = new Set(ALL_WEAPON_IDS);
const ALL_FREE_SKINS = COSMETIC_CATALOG.map((c) => c.id);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

interface StoreData {
  users: Record<string, PlayerProfile>;
  leaderboard: LeaderboardEntry[];
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

let storeCache: StoreData | null = null;

function ensureStore(): StoreData {
  if (storeCache) return storeCache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      storeCache = {
        users: parsed.users ?? {},
        leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
      };
      return storeCache;
    } catch {
      // Fall through to clean store
    }
  }
  storeCache = {
    users: {},
    leaderboard: [],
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

export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'PahadiScout';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : 'PahadiScout';
}

export function sanitizeDistrict(raw: unknown): HimachalDistrict {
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
    existing.ownedSkins = [...ALL_FREE_SKINS];
    if (!existing.creatureId) existing.creatureId = 'commando';
    if (!existing.preferredWeapon) existing.preferredWeapon = 'm416lite';
    saveStore();
    return existing;
  }
  const profile: PlayerProfile = {
    id: params.id,
    name: sanitizeName(params.name),
    provider: params.provider,
    district: sanitizeDistrict(params.district),
    coins: 0,
    ownedSkins: [...ALL_FREE_SKINS],
    equippedSkin: 'default',
    creatureId: 'commando',
    preferredWeapon: 'm416lite',
    wins: 0,
    kills: 0,
    matches: 0,
  };
  data.users[params.id] = profile;
  saveStore();
  return profile;
}

export function getUserById(userId: string): PlayerProfile | null {
  const data = ensureStore();
  return data.users[userId] ?? null;
}

export function updateUserCustomization(
  userId: string,
  updates: {
    skinId?: string;
    creatureId?: string;
    preferredWeapon?: string;
  }
): PlayerProfile | null {
  const data = ensureStore();
  const user = data.users[userId];
  if (!user) return null;
  user.ownedSkins = [...ALL_FREE_SKINS];
  if (updates.skinId && ALL_FREE_SKINS.includes(updates.skinId)) {
    user.equippedSkin = updates.skinId;
  }
  if (updates.creatureId) {
    user.creatureId = sanitizeCreature(updates.creatureId);
  }
  if (updates.preferredWeapon) {
    user.preferredWeapon = sanitizeWeapon(updates.preferredWeapon);
  }
  saveStore();
  return user;
}

export function recordMatchResult(params: {
  playerId: string;
  name: string;
  district: HimachalDistrict;
  provider: AuthProvider;
  kills: number;
  won: boolean;
  placement: number;
}): { entry: LeaderboardEntry; user: PlayerProfile | null } {
  const data = ensureStore();
  const kills = Math.max(0, Math.min(99, Math.floor(params.kills)));
  const placement = Math.max(1, Math.min(100, Math.floor(params.placement)));
  const matchScore = kills * 120 + (params.won ? 600 : Math.max(20, 260 - placement * 2));

  const user: PlayerProfile | null = data.users[params.playerId] ?? null;
  if (user) {
    user.kills += kills;
    user.matches += 1;
    if (params.won) user.wins += 1;
  }

  let entry = data.leaderboard.find((e) => e.playerId === params.playerId);
  if (entry) {
    entry.name = sanitizeName(params.name);
    entry.district = sanitizeDistrict(params.district);
    entry.score += matchScore;
    entry.kills += kills;
    entry.wins += params.won ? 1 : 0;
    entry.matches += 1;
    entry.updatedAt = new Date().toISOString();
  } else {
    entry = {
      id: `lb_${params.playerId}`,
      playerId: params.playerId,
      name: sanitizeName(params.name),
      district: sanitizeDistrict(params.district),
      provider: params.provider,
      score: matchScore,
      kills,
      wins: params.won ? 1 : 0,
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
  return { entry, user };
}

export function getLeaderboard(districtFilter?: string): LeaderboardEntry[] {
  const data = ensureStore();
  const sorted = [...data.leaderboard].sort((a, b) => b.score - a.score);
  if (districtFilter && districtFilter !== 'All' && VALID_DISTRICTS.has(districtFilter as HimachalDistrict)) {
    return sorted.filter((e) => e.district === districtFilter).slice(0, 50);
  }
  return sorted.slice(0, 50);
}
