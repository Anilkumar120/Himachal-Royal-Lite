import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { PlayerProfile } from './shared/types.ts';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function subscribeFirebaseAuth(
  onChange: (state: { ready: boolean; uid: string | null }) => void
): Unsubscribe {
  return onAuthStateChanged(auth, (fbUser) => {
    onChange({ ready: true, uid: fbUser?.uid ?? null });
  });
}

export async function signInWithGooglePopup(): Promise<{
  uid: string;
  idToken: string;
  displayName: string | null;
  email: string | null;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return {
    uid: cred.user.uid,
    idToken,
    displayName: cred.user.displayName,
    email: cred.user.email,
  };
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore
  }
}

function sanitizeBlueprintId(raw: unknown, fallback: string, maxLen = 48): string {
  const cleaned = String(raw ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, maxLen);
  return cleaned || fallback;
}

function clampBoundedInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val ?? min));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export async function syncPlayerProfileToCloud(profile: PlayerProfile): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const uid = sanitizeBlueprintId(fbUser.uid, '', 128);
  if (!uid) return;

  const docPath = `players/${uid}`;
  const ref = doc(db, 'players', uid);

  const safeName = String(profile.name ?? 'PahadiScout').trim().slice(0, 24);
  const displayName = safeName.length >= 2 ? safeName : 'PahadiScout';
  const safeDistrict = String(profile.district ?? 'Shimla').trim().slice(0, 32);
  const district = safeDistrict.length >= 2 ? safeDistrict : 'Shimla';

  const mutableFields = {
    displayName,
    district,
    level: clampBoundedInt(profile.level, 1, 100),
    xp: clampBoundedInt(profile.xp, 0, 10_000_000),
    coins: clampBoundedInt(profile.coins, 0, 10_000_000),
    wins: clampBoundedInt(profile.wins, 0, 1_000_000),
    kills: clampBoundedInt(profile.kills, 0, 10_000_000),
    equippedSkin: sanitizeBlueprintId(profile.equippedSkin, 'default', 48),
    creatureId: sanitizeBlueprintId(profile.creatureId, 'commando', 48),
    preferredWeapon: sanitizeBlueprintId(profile.preferredWeapon, 'm416lite', 48),
    updatedAt: serverTimestamp(),
  };

  let existsSnap = false;
  try {
    const snap = await getDoc(ref);
    existsSnap = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  try {
    if (existsSnap) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ownerUid: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsSnap ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}
