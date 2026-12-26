import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALL_SKIN_CATALOG,
  CLASSIC_CRATE_COST,
  COSMETIC_CATALOG,
  CREATURE_CATALOG,
  MATCH_MODES,
  PET_CATALOG,
  PREMIUM_CRATE_COST,
  ROYAL_PASS_COST,
  SPIN_UNIT_COST,
  type HimachalDistrict,
  type MatchModeId,
} from './src/shared/types.ts';
import { attachMultiplayerServer } from './server/multiplayer.ts';
import { fetchLiveHimachalWeather } from './server/weatherService.ts';
import {
  buyRoyalPass,
  claimRoyalePassReward,
  claimRpMission,
  createOrUpdateUser,
  createSquadInvite,
  getLeaderboard,
  getUserById,
  listSquadInvitesForUser,
  loginUser,
  manageCrew,
  openCrate,
  purchaseRoyalePassLevels,
  recordMatchResult,
  redeemRpPointCard,
  redeemRpShopItem,
  registerUser,
  removeSquadInvite,
  sanitizeDistrict,
  sanitizeName,
  searchPlayers,
  signSessionToken,
  spinLuckyWheel,
  updateUserCustomization,
  upgradeWorkshopItem,
  verifySessionToken,
} from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const APP_VERSION = '4.1.0';
const DIST_DIR = path.resolve(__dirname, 'dist');
const APP_BUILD_ID = (() => {
  try {
    const idx = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(idx)) {
      return `${APP_VERSION}-${Math.floor(fs.statSync(idx).mtimeMs)}`;
    }
  } catch {
    // ignore
  }
  return process.env.K_REVISION ?? APP_VERSION;
})();

interface PendingOAuthState {
  provider: 'google' | 'facebook';
  redirectUri: string;
  district: HimachalDistrict;
  expiresAt: number;
}

const oauthGlobal = globalThis as typeof globalThis & {
  __hrPendingOAuthStates?: Map<string, PendingOAuthState>;
};
const pendingOAuthStates = (oauthGlobal.__hrPendingOAuthStates ??= new Map<string, PendingOAuthState>());

function createOAuthStateEntry(
  provider: 'google' | 'facebook',
  redirectUri: string,
  district: HimachalDistrict
): string {
  const now = Date.now();
  for (const [k, v] of pendingOAuthStates.entries()) {
    if (v.expiresAt <= now) pendingOAuthStates.delete(k);
  }
  while (pendingOAuthStates.size >= 500) {
    const first = pendingOAuthStates.keys().next().value;
    if (!first) break;
    pendingOAuthStates.delete(first);
  }
  const state = crypto.randomBytes(24).toString('hex');
  pendingOAuthStates.set(state, {
    provider,
    redirectUri,
    district,
    expiresAt: now + 10 * 60 * 1000,
  });
  return state;
}

function consumeOAuthStateEntry(
  provider: 'google' | 'facebook',
  state: unknown
): PendingOAuthState | null {
  if (typeof state !== 'string' || !state) return null;
  const entry = pendingOAuthStates.get(state);
  if (entry) {
    pendingOAuthStates.delete(state);
    if (entry.provider === provider && entry.expiresAt > Date.now()) {
      return entry;
    }
    return null;
  }
  return null;
}

function getAppBaseUrl(req?: Request): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw) && !raw.includes('MY_APP_URL')) {
    return raw.replace(/\/+$/, '');
  }
  const fwdHost = req?.get('x-forwarded-host') || req?.get('host');
  const fwdProto = req?.get('x-forwarded-proto') || req?.protocol || 'https';
  if (fwdHost && !fwdHost.startsWith('localhost') && !fwdHost.startsWith('127.0.0.1')) {
    return `${fwdProto.split(',')[0].trim()}://${fwdHost.split(',')[0].trim()}`;
  }
  return `http://localhost:${PORT}`;
}

function getCandidateCallbackUrls(req: Request, callbackPath: string): string[] {
  const urls = new Set<string>();
  const primary = `${getAppBaseUrl(req)}${callbackPath}`;
  urls.add(primary);
  if (primary.includes('ais-dev-')) {
    urls.add(primary.replace('ais-dev-', 'ais-pre-'));
  } else if (primary.includes('ais-pre-')) {
    urls.add(primary.replace('ais-pre-', 'ais-dev-'));
  }
  const fwdHost = req.get('x-forwarded-host') || req.get('host');
  const fwdProto = req.get('x-forwarded-proto') || req.protocol || 'https';
  if (fwdHost && !fwdHost.startsWith('localhost') && !fwdHost.startsWith('127.0.0.1')) {
    const reqUrl = `${fwdProto.split(',')[0].trim()}://${fwdHost.split(',')[0].trim()}${callbackPath}`;
    urls.add(reqUrl);
  }
  return Array.from(urls);
}

function getFirebaseProjectId(): string | null {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    const pid = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
    if (!pid || pid === 'remixed-project-id') return null;
    return pid;
  } catch {
    return null;
  }
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedFirebaseCerts && cachedFirebaseCerts.expiresAt > now) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERTS_URL, { signal: AbortSignal.timeout(5000) });
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  cachedFirebaseCerts = { certs, expiresAt: now + maxAgeSec * 1000 };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const parsed: unknown = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid JWT JSON segment.');
  }
  return parsed as T;
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<{ uid: string; email?: string; name?: string }> {
  const parts = idToken.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerB64);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported Firebase token header.');
  }
  let certs = await getFirebasePublicCerts();
  let certPem = certs[header.kid];
  if (typeof certPem !== 'string') {
    certs = await getFirebasePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (typeof certPem !== 'string' || !certPem.includes('BEGIN CERTIFICATE')) {
    throw new Error('Unknown Firebase signing key.');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(signatureB64, 'base64url');
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error('Invalid Firebase token signature.');
  }
  const payload = decodeBase64UrlJson<{
    aud?: unknown;
    iss?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    email?: unknown;
    name?: unknown;
  }>(payloadB64);
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) {
    throw new Error('Invalid Firebase token audience.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid Firebase token issuer.');
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
    throw new Error('Expired Firebase token.');
  }
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) {
    throw new Error('Invalid Firebase token issued-at time.');
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' || !Number.isFinite(payload.auth_time) || payload.auth_time > nowSec + 300)
  ) {
    throw new Error('Invalid Firebase token auth time.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Invalid Firebase token subject.');
  }
  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

function getBearerUser(req: Request) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const uid = verifySessionToken(auth.slice(7).trim());
  if (!uid) return null;
  return getUserById(uid);
}

function oauthCallbackHtml(payload: Record<string, unknown>): string {
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<!doctype html>
<html>
  <body style="background:#0f1722;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
    <p>Authentication complete. Returning to Himachal Royale Lite...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${safeJson}, window.location.origin);
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/app/version', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ version: APP_VERSION, buildId: APP_BUILD_ID });
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const district = sanitizeDistrict(req.query.district);
    const weather = await fetchLiveHimachalWeather(district);
    res.json({ weather });
  });

  app.get('/api/auth/providers', (req: Request, res: Response) => {
    const baseUrl = getAppBaseUrl(req);
    const googleCallbackUrls = getCandidateCallbackUrls(req, '/auth/google/callback');
    const firebaseGoogleEnabled = Boolean(getFirebaseProjectId());
    res.json({
      googleConfigured: Boolean(
        firebaseGoogleEnabled || (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
      ),
      firebaseGoogleEnabled,
      facebookConfigured: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
      googleCallbackUrl: `${baseUrl}/auth/google/callback`,
      googleCallbackUrls,
      facebookCallbackUrl: `${baseUrl}/auth/facebook/callback`,
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const district = sanitizeDistrict(req.body?.district);
    const result = registerUser({ name: rawName, password, district });
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const token = signSessionToken(result.user.id);
    res.json({ token, user: result.user });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = loginUser({ name: rawName, password });
    if ('error' in result) {
      res.status(401).json({ error: result.error });
      return;
    }
    const token = signSessionToken(result.user.id);
    res.json({ token, user: result.user });
  });

  app.post('/api/auth/guest', (req: Request, res: Response) => {
    const name = sanitizeName(req.body?.name);
    const district = sanitizeDistrict(req.body?.district);
    const guestId =
      typeof req.body?.existingId === 'string' && req.body.existingId.startsWith('guest_')
        ? req.body.existingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
        : `guest_${crypto.randomUUID().slice(0, 12)}`;

    const user = createOrUpdateUser({
      id: guestId,
      name,
      provider: 'guest',
      district,
    });
    const token = signSessionToken(user.id);
    res.json({ token, user });
  });

  app.post('/api/auth/firebase', async (req: Request, res: Response) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const district = sanitizeDistrict(req.body?.district);
    const projectId = getFirebaseProjectId();
    if (!projectId) {
      res.status(503).json({ error: 'Firebase Authentication is not configured for this environment.' });
      return;
    }
    if (!idToken) {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(idToken, projectId);
      const safeUid = decoded.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28);
      const fallbackName =
        typeof decoded.email === 'string' && decoded.email.includes('@')
          ? decoded.email.split('@')[0]
          : 'GoogleWarrior';
      const displayName = sanitizeName(
        typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name : fallbackName
      );
      const user = createOrUpdateUser({
        id: `google_${safeUid}`,
        name: displayName,
        provider: 'google',
        district,
      });
      const token = signSessionToken(user.id);
      res.json({ token, user });
    } catch {
      res.status(401).json({ error: 'Could not verify Google Sign-In token. Please try again.' });
    }
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ user });
  });

  app.get('/api/auth/google/url', (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = `${getAppBaseUrl(req)}/auth/google/callback`;
    const callbackUrls = getCandidateCallbackUrls(req, '/auth/google/callback');
    if (!clientId || !clientSecret) {
      res.status(503).json({
        error: 'Google OAuth requires GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in Secrets (Guest Login works free anytime).',
        callbackUrl: redirectUri,
        callbackUrls,
      });
      return;
    }
    const district = sanitizeDistrict(req.query.district);
    const state = createOAuthStateEntry('google', redirectUri, district);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid profile email',
      state,
      prompt: 'select_account',
    });
    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      redirectUri,
      callbackUrls,
    });
  });

  app.get(['/auth/google/callback', '/auth/google/callback/'], async (req: Request, res: Response) => {
    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const stateEntry = consumeOAuthStateEntry('google', req.query.state);
    const redirectUri = stateEntry?.redirectUri ?? `${getAppBaseUrl(req)}/auth/google/callback`;
    const district: HimachalDistrict = stateEntry?.district ?? 'Shimla';

    if (oauthErr) {
      res.status(400).send(
        oauthCallbackHtml({
          type: 'OAUTH_AUTH_ERROR',
          error: `Google OAuth rejected (${oauthErr}). Authorized Redirect URI: ${redirectUri}`,
          callbackUrl: redirectUri,
        })
      );
      return;
    }
    if (!code || !clientId || !clientSecret || !stateEntry) {
      res.status(400).send(
        oauthCallbackHtml({
          type: 'OAUTH_AUTH_ERROR',
          error: !stateEntry
            ? 'Invalid or expired Google OAuth session state. Please tap Google Login again.'
            : 'Missing Google OAuth credentials or authorization code.',
          callbackUrl: redirectUri,
        })
      );
      return;
    }
    try {
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        const msg =
          tokenData.error === 'redirect_uri_mismatch'
            ? `redirect_uri_mismatch — Add this exact URI in Google Cloud Console: ${redirectUri}`
            : tokenData.error_description || tokenData.error || 'Google token exchange failed.';
        res.status(400).send(
          oauthCallbackHtml({
            type: 'OAUTH_AUTH_ERROR',
            error: msg,
            callbackUrl: redirectUri,
          })
        );
        return;
      }
      const userResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const gUser = (await userResp.json()) as { id?: string; name?: string };
      const user = createOrUpdateUser({
        id: `google_${gUser.id ?? crypto.randomUUID().slice(0, 10)}`,
        name: gUser.name ?? 'GooglePlayer',
        provider: 'google',
        district,
      });
      const token = signSessionToken(user.id);
      res.send(oauthCallbackHtml({ type: 'OAUTH_AUTH_SUCCESS', token, user }));
    } catch {
      res.status(500).send(
        oauthCallbackHtml({
          type: 'OAUTH_AUTH_ERROR',
          error: 'Google OAuth network error during token exchange.',
          callbackUrl: redirectUri,
        })
      );
    }
  });

  app.get('/api/auth/facebook/url', (req: Request, res: Response) => {
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    const redirectUri = `${getAppBaseUrl(req)}/auth/facebook/callback`;
    if (!appId || !appSecret) {
      res.status(503).json({
        error: 'Facebook OAuth requires FACEBOOK_APP_ID & FACEBOOK_APP_SECRET in Secrets (Guest Login works free anytime).',
        callbackUrl: redirectUri,
      });
      return;
    }
    const district = sanitizeDistrict(req.query.district);
    const state = createOAuthStateEntry('facebook', redirectUri, district);
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public_profile',
      state,
    });
    res.json({ url: `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`, redirectUri });
  });

  app.get(['/auth/facebook/callback', '/auth/facebook/callback/'], async (req: Request, res: Response) => {
    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    const stateEntry = consumeOAuthStateEntry('facebook', req.query.state);
    const redirectUri = stateEntry?.redirectUri ?? `${getAppBaseUrl(req)}/auth/facebook/callback`;
    const district: HimachalDistrict = stateEntry?.district ?? 'Manali';

    if (oauthErr || !code || !appId || !appSecret || !stateEntry) {
      res.status(400).send(
        oauthCallbackHtml({
          type: 'OAUTH_AUTH_ERROR',
          error: oauthErr ? `Facebook OAuth error: ${oauthErr}` : 'Missing Facebook App credentials or code.',
          callbackUrl: redirectUri,
        })
      );
      return;
    }
    try {
      const tokenParams = new URLSearchParams({
        client_id: appId,
        redirect_uri: redirectUri,
        client_secret: appSecret,
        code,
      });
      const tokenResp = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?${tokenParams.toString()}`);
      const tokenData = (await tokenResp.json()) as { access_token?: string };
      if (!tokenData.access_token) {
        res.status(400).send(oauthCallbackHtml({ type: 'OAUTH_AUTH_ERROR', error: 'Facebook token exchange failed.' }));
        return;
      }
      const userResp = await fetch(
        `https://graph.facebook.com/me?fields=id,name&access_token=${encodeURIComponent(tokenData.access_token)}`
      );
      const fbUser = (await userResp.json()) as { id?: string; name?: string };
      const user = createOrUpdateUser({
        id: `fb_${fbUser.id ?? crypto.randomUUID().slice(0, 10)}`,
        name: fbUser.name ?? 'FacebookPlayer',
        provider: 'facebook',
        district,
      });
      const token = signSessionToken(user.id);
      res.send(oauthCallbackHtml({ type: 'OAUTH_AUTH_SUCCESS', token, user }));
    } catch {
      res.status(500).send(oauthCallbackHtml({ type: 'OAUTH_AUTH_ERROR', error: 'Facebook OAuth error.' }));
    }
  });

  // Regional Himachal Leaderboard
  app.get('/api/leaderboard', (req: Request, res: Response) => {
    const district = typeof req.query.district === 'string' ? req.query.district : 'All';
    res.json({ entries: getLeaderboard(district) });
  });

  app.post('/api/leaderboard/sync', (req: Request, res: Response) => {
    const authUser = getBearerUser(req);
    const items = Array.isArray(req.body?.results) ? req.body.results : [req.body];
    let latestUser = authUser;

    let latestProgress: ReturnType<typeof recordMatchResult>['progress'] | undefined;

    for (const item of items.slice(0, 20)) {
      if (!item || typeof item !== 'object') continue;
      const kills = Number((item as Record<string, unknown>).kills ?? 0);
      const won = Boolean((item as Record<string, unknown>).won);
      const placement = Number((item as Record<string, unknown>).placement ?? 50);
      const isRanked = Boolean((item as Record<string, unknown>).isRanked);
      const earlyExit = Boolean((item as Record<string, unknown>).earlyExit);
      const inPlaneOrLater = Boolean((item as Record<string, unknown>).inPlaneOrLater);
      const eliminated = Boolean((item as Record<string, unknown>).eliminated);
      const playerId = authUser
        ? authUser.id
        : typeof (item as Record<string, unknown>).playerId === 'string'
        ? String((item as Record<string, unknown>).playerId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
        : `offline_${crypto.randomUUID().slice(0, 8)}`;

      const result = recordMatchResult({
        playerId,
        name: authUser ? authUser.name : sanitizeName((item as Record<string, unknown>).name),
        district: authUser ? authUser.district : sanitizeDistrict((item as Record<string, unknown>).district),
        provider: authUser ? authUser.provider : 'guest',
        kills: Number.isFinite(kills) ? kills : 0,
        won,
        placement: Number.isFinite(placement) ? placement : 50,
        isRanked,
        earlyExit,
        inPlaneOrLater,
        eliminated,
      });
      if (result.user) latestUser = result.user;
      latestProgress = result.progress;
    }

    res.json({
      synced: true,
      user: latestUser,
      progress: latestProgress,
      entries: getLeaderboard('All'),
    });
  });

  // 100% Free Armory, Creature, Pets, 7-Slot Skins, Royal Pass, Crates & 1x-10x Spin
  app.get('/api/armory/catalog', (_req: Request, res: Response) => {
    res.json({
      skins: COSMETIC_CATALOG,
      creatures: CREATURE_CATALOG,
      pets: PET_CATALOG,
      slotSkins: ALL_SKIN_CATALOG,
      freeToPlay: true,
    });
  });

  app.get('/api/players/search', (req: Request, res: Response) => {
    const authUser = getBearerUser(req);
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({ players: searchPlayers(q, authUser?.id) });
  });

  app.get('/api/squad/invites', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.json({ invites: [] });
      return;
    }
    res.json({ invites: listSquadInvitesForUser(user.id) });
  });

  let pushLobbyInviteRef: ((invite: import('./src/shared/types.ts').SquadInviteItem) => boolean) | null = null;

  app.post('/api/squad/invite', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to send squad invites.' });
      return;
    }
    const toUserId =
      typeof req.body?.toUserId === 'string'
        ? req.body.toUserId
        : typeof req.body?.toId === 'string'
        ? req.body.toId
        : '';
    const roomCode = typeof req.body?.roomCode === 'string' ? req.body.roomCode : 'HIMACHAL-1';
    const rawMode = typeof req.body?.matchMode === 'string' ? req.body.matchMode : 'squad';
    const matchMode = (MATCH_MODES.some((m) => m.id === rawMode) ? rawMode : 'squad') as MatchModeId;
    const rawVariant = typeof req.body?.modeVariant === 'string' ? req.body.modeVariant : undefined;
    const partyId = typeof req.body?.partyId === 'string' ? req.body.partyId : undefined;
    const result = createSquadInvite({
      fromUser: user,
      toUserId,
      roomCode,
      matchMode,
      modeVariant: rawVariant as import('./src/shared/types.ts').GameModeVariant | undefined,
      partyId,
    });
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const deliveredLive = pushLobbyInviteRef?.(result.invite) ?? false;
    res.json({ ...result, deliveredLive });
  });

  app.post('/api/squad/respond', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const inviteId = typeof req.body?.inviteId === 'string' ? req.body.inviteId : '';
    const accept = req.body?.accept === true;
    const removed = removeSquadInvite(user.id, inviteId);
    res.json({ ok: true, accepted: accept, invite: removed });
  });

  app.get('/api/shop/catalog', (_req: Request, res: Response) => {
    res.json({
      catalog: ALL_SKIN_CATALOG,
      royalPassCost: ROYAL_PASS_COST,
      classicCrateCost: CLASSIC_CRATE_COST,
      premiumCrateCost: PREMIUM_CRATE_COST,
      spinUnitCost: SPIN_UNIT_COST,
      freeToPlay: true,
    });
  });

  app.post('/api/shop/buy-pass', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Register or sign in first.' });
      return;
    }
    const tier = req.body?.tier === 'elite_plus' ? 'elite_plus' : 'elite';
    const result = buyRoyalPass(user.id, tier);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/rp/claim', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const claimAll = req.body?.claimAll === true;
    const level = typeof req.body?.level === 'number' ? req.body.level : Number(req.body?.level ?? 0);
    const track = req.body?.track === 'elite' ? 'elite' : 'free';
    const result = claimRoyalePassReward(user.id, { claimAll, level, track });
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/rp/buy-levels', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const count = Math.max(1, Math.min(50, Math.floor(Number(req.body?.count ?? 1) || 1)));
    const result = purchaseRoyalePassLevels(user.id, count);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/rp/redeem-card', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const count = Math.max(1, Math.min(50, Math.floor(Number(req.body?.count ?? 1) || 1)));
    const result = redeemRpPointCard(user.id, count);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/rp/claim-mission', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const missionId = typeof req.body?.missionId === 'string' ? req.body.missionId : '';
    const result = claimRpMission(user.id, missionId);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/rp/redeem-shop', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const result = redeemRpShopItem(user.id, itemId);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/shop/open-crate', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Register or sign in first.' });
      return;
    }
    const crateType = req.body?.crateType === 'premium' ? 'premium' : 'classic';
    const useCoupon = req.body?.useCoupon === true;
    const count = Number(req.body?.count) === 10 ? 10 : 1;
    const result = openCrate(user.id, crateType, useCoupon, count);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/shop/spin', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Register or sign in first.' });
      return;
    }
    const rawCount = Number(req.body?.count ?? 1);
    const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(10, Math.floor(rawCount))) : 1;
    const result = spinLuckyWheel(user.id, count);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/profile/customize', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    const updated = updateUserCustomization(user.id, {
      name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      skinId: typeof req.body?.skinId === 'string' ? req.body.skinId : undefined,
      creatureId: typeof req.body?.creatureId === 'string' ? req.body.creatureId : undefined,
      preferredWeapon:
        typeof req.body?.preferredWeapon === 'string' ? req.body.preferredWeapon : undefined,
      equippedPet: typeof req.body?.equippedPet === 'string' ? req.body.equippedPet : undefined,
      equippedPetVariant:
        typeof req.body?.equippedPetVariant === 'string' ? req.body.equippedPetVariant : undefined,
      equippedSkins:
        req.body?.equippedSkins && typeof req.body.equippedSkins === 'object'
          ? (req.body.equippedSkins as Record<string, unknown>)
          : undefined,
      equippedVehicleSkins:
        req.body?.equippedVehicleSkins && typeof req.body.equippedVehicleSkins === 'object'
          ? (req.body.equippedVehicleSkins as Record<string, string>)
          : undefined,
      equippedEmotes: Array.isArray(req.body?.equippedEmotes) ? req.body.equippedEmotes : undefined,
    });
    res.json({ user: updated });
  });

  app.post('/api/workshop/upgrade', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const kind = req.body?.kind === 'xsuit' ? 'xsuit' : 'gun';
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const result = upgradeWorkshopItem(user.id, kind, itemId);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/crew/action', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const action = req.body?.action === 'create' || req.body?.action === 'leave' ? req.body.action : 'join';
    const result = manageCrew(user.id, action, req.body?.payload);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  const httpServer = http.createServer(app);
  const mpServer = attachMultiplayerServer(httpServer);
  pushLobbyInviteRef = mpServer.pushLobbyInvite;

  app.get('/api/rooms', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ rooms: mpServer.getActiveRooms() });
  });

  // Digital Asset Links for Google Play Store Trusted Web Activity (TWA)
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const packageName =
      process.env.ANDROID_PACKAGE_NAME?.trim() || 'com.himachalroyale.lite';
    const fingerprints = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(
      fingerprints.length > 0
        ? [
            {
              relation: ['delegate_permission/common.handle_all_urls'],
              target: {
                namespace: 'android_app',
                package_name: packageName,
                sha256_cert_fingerprints: fingerprints,
              },
            },
          ]
        : []
    );
  });

  app.use((req, res, next) => {
    if (
      req.path === '/sw.js' ||
      req.path === '/registerSW.js' ||
      req.path === '/manifest.webmanifest' ||
      req.path === '/index.html' ||
      req.path === '/'
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
          path: '/__vite_hmr',
        },
        hmr: {
          server: httpServer,
          path: '/__vite_hmr',
          overlay: !hmrDisabled,
        },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(DIST_DIR, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Himachal Royale Lite server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
