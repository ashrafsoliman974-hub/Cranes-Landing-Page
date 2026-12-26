import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import appletConfig from '../../firebase-applet-config.json';

const readEnv = (value: unknown, fallback: string): string => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) return trimmed;
  }
  return fallback;
};

const firebaseConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY, appletConfig.apiKey),
  authDomain: readEnv(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    appletConfig.authDomain
  ),
  projectId: readEnv(
    import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appletConfig.projectId
  ),
  storageBucket: readEnv(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    appletConfig.storageBucket
  ),
  messagingSenderId: readEnv(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appletConfig.messagingSenderId
  ),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID, appletConfig.appId),
};

const databaseId = readEnv(
  import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
  appletConfig.firestoreDatabaseId
);

export const app: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);

function createFirestoreInstance(): Firestore {
  const settings = {
    // Auto-detect buffering proxies instead of forcing XHR long-polling with an
    // aggressive 5s timeout, which caused premature disconnects and 10s offline errors.
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
  };
  try {
    return databaseId
      ? initializeFirestore(app, settings, databaseId)
      : initializeFirestore(app, settings);
  } catch {
    return databaseId
      ? getFirestore(app, databaseId)
      : getFirestore(app);
  }
}

export const db: Firestore = createFirestoreInstance();
export const storage: FirebaseStorage = getStorage(app);

export type FirestoreReachability = 'ok' | 'config_error' | 'unreachable';

let connectionChecked = false;
let reachabilityCache: { status: FirestoreReachability; checkedAt: number } | null =
  null;
let inflightReachability: Promise<FirestoreReachability> | null = null;
const UNREACHABLE_TTL_MS = 60_000;

async function probeFirestoreRestReachability(): Promise<FirestoreReachability> {
  const targetDb = databaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(targetDb)}/documents:runQuery?key=${encodeURIComponent(
    firebaseConfig.apiKey
  )}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'fleet' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'translationStatus' },
              op: 'EQUAL',
              value: { stringValue: 'reviewed' },
            },
          },
          limit: 1,
        },
      }),
      signal: controller.signal,
    });
    if (response.ok) {
      return 'ok';
    }
    const text = await response.text().catch(() => '');
    if (response.status === 403) {
      if (
        text.includes('API_KEY_INVALID') ||
        !text.includes('PERMISSION_DENIED')
      ) {
        return 'config_error';
      }
      return 'ok';
    }
    if (response.status === 404 && text.includes('does not exist')) {
      return 'config_error';
    }
    return 'config_error';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}

export async function getFirestoreReachability(): Promise<FirestoreReachability> {
  if (reachabilityCache) {
    const age = Date.now() - reachabilityCache.checkedAt;
    if (reachabilityCache.status !== 'unreachable' || age < UNREACHABLE_TTL_MS) {
      return reachabilityCache.status;
    }
  }
  if (!inflightReachability) {
    inflightReachability = probeFirestoreRestReachability()
      .then((status) => {
        reachabilityCache = { status, checkedAt: Date.now() };
        return status;
      })
      .finally(() => {
        inflightReachability = null;
      });
  }
  return inflightReachability;
}

export async function canReachFirestoreFromBrowser(): Promise<boolean> {
  return (await getFirestoreReachability()) === 'ok';
}

async function probeServerFirebaseHealth(): Promise<FirestoreReachability> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch('/api/firebase/health', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      return 'unreachable';
    }
    const data = (await response.json()) as {
      ok?: boolean;
      configError?: boolean;
    };
    if (data.ok) return 'ok';
    if (data.configError) return 'config_error';
    return 'unreachable';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}

export async function testConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;

  const restStatus = await getFirestoreReachability();
  if (restStatus === 'config_error') {
    console.error('Please check your Firebase configuration.');
    return;
  }
  if (restStatus === 'unreachable') {
    const serverStatus = await probeServerFirebaseHealth();
    if (serverStatus === 'config_error') {
      console.error('Please check your Firebase configuration.');
    } else if (serverStatus === 'ok') {
      console.warn(
        'Firebase backend is healthy and reachable from the server, but this browser could not reach firestore.googleapis.com directly (check network, firewall, VPN, or browser extensions). Public pages will use bundled data.'
      );
    } else {
      console.warn(
        'Cloud Firestore is temporarily unreachable from this device. Public pages will use bundled data until connectivity returns.'
      );
    }
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.warn(
        'Firestore REST endpoint is reachable, but the real-time stream timed out in this network environment. Using fallback data until streaming connects.'
      );
    }
  }
}

