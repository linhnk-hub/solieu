import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const ALLOWED_ADMIN_EMAIL = 'linhnk2013@gmail.com';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
  login_hint: ALLOWED_ADMIN_EMAIL,
});

export const isAuthorizedUser = (user: User | null | undefined): boolean => {
  if (!user || !user.email) return false;
  return (
    user.email.trim().toLowerCase() === ALLOWED_ADMIN_EMAIL &&
    user.emailVerified === true
  );
};

const dbCache = new Map<string, Firestore>();

const getOrInitDb = (databaseId: string): Firestore => {
  const existing = dbCache.get(databaseId);
  if (existing) return existing;
  try {
    const instance = initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      databaseId
    );
    dbCache.set(databaseId, instance);
    return instance;
  } catch {
    const fallback = getFirestore(app, databaseId);
    dbCache.set(databaseId, fallback);
    return fallback;
  }
};

const configuredDbId = (firebaseConfig.firestoreDatabaseId || '').trim();
const initialDbId = configuredDbId || '(default)';
export let db: Firestore = getOrInitDb(initialDbId);
export let activeDatabaseId: string = initialDbId;
export const getActiveDb = (): Firestore => db;

let connectionFailureMessage: string | null = null;
let connectionProbePromise: Promise<Firestore> | null = null;

export const getFirestoreConnectionIssue = (): string | null => connectionFailureMessage;

const isDatabaseUnreachableError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('the client is offline') ||
    msg.includes('not-found') ||
    msg.includes('does not exist') ||
    msg.includes('unavailable')
  );
};

export const ensureActiveDb = (): Promise<Firestore> => {
  if (connectionProbePromise) return connectionProbePromise;

  connectionProbePromise = (async () => {
    const candidates = configuredDbId
      ? [configuredDbId]
      : ['(default)', 'solieu', 'solieudh', 'solieu4711'];

    for (const candidateId of candidates) {
      const candidateDb = getOrInitDb(candidateId);
      try {
        await getDocFromServer(doc(candidateDb, 'test', 'connection'));
        db = candidateDb;
        activeDatabaseId = candidateId;
        connectionFailureMessage = null;
        return candidateDb;
      } catch (error) {
        if (!isDatabaseUnreachableError(error)) {
          // Reaching the server (e.g. permission-denied) proves this database exists
          db = candidateDb;
          activeDatabaseId = candidateId;
          connectionFailureMessage = null;
          return candidateDb;
        }
      }
    }

    connectionFailureMessage =
      `Chưa kết nối được cơ sở dữ liệu Firestore trên project "${firebaseConfig.projectId}". ` +
      'Vui lòng kiểm tra trên Firebase Console xem bạn đã tạo database Firestore "(default)" hoặc "solieu" chưa và đã bật mạng ổn định.';
    console.warn(connectionFailureMessage);
    return db;
  })();

  return connectionProbePromise;
};

void ensureActiveDb();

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
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
