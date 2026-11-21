/**
 * Firebase initialisation — lazy and fault-tolerant.
 *
 * The app works fully offline without any Firebase credentials. When all six
 * VITE_FIREBASE_* environment variables are present the Firebase app and AI
 * Logic service are initialised exactly once; otherwise both exports are null
 * and callers fall back to the on-device (Chrome Prompt API) path.
 *
 * Rules:
 *  - No secrets in source: every value comes from import.meta.env.
 *  - initializeApp() is called at most once (module-level singleton).
 *  - Any initialisation error is caught and logged; it never crashes the app.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';

function readConfig(): Record<string, string> | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined;
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;

  // All six variables must be non-empty for Firebase to function.
  if (!apiKey || !authDomain || !projectId || !storageBucket || !messagingSenderId || !appId) {
    return null;
  }
  return { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId };
}

let firebaseApp: FirebaseApp | null = null;
let firebaseAI: AI | null = null;

try {
  const config = readConfig();
  if (config) {
    firebaseApp = initializeApp(config);
    firebaseAI = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  }
} catch (err) {
  // Log but never crash — the app functions without Firebase.
  console.warn('[PocketBridge] Firebase initialisation failed:', err);
  firebaseApp = null;
  firebaseAI = null;
}

/** The Firebase app instance, or null when credentials are not configured. */
export { firebaseApp };

/** The Firebase AI Logic service, or null when credentials are not configured. */
export { firebaseAI };

/** True when Firebase AI Logic is available for cloud inference. */
export function isCloudAIAvailable(): boolean {
  return firebaseAI !== null;
}
