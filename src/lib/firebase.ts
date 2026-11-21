/**
 * Firebase initialisation — lazy and fault-tolerant.
 *
 * The app works fully offline without any Firebase credentials. When all six
 * VITE_FIREBASE_* environment variables are present the Firebase app, App Check,
 * and AI Logic service are initialised exactly once; otherwise both exports are
 * null and callers surface a "cloud unavailable" message.
 *
 * App Check:
 *  - Production: ReCaptchaV3Provider using VITE_RECAPTCHA_SITE_KEY.
 *  - Local development: set VITE_APPCHECK_DEBUG_TOKEN in .env.local.
 *    The token value is written to self.FIREBASE_APPCHECK_DEBUG_TOKEN before
 *    initializeAppCheck() so Firebase picks it up automatically.
 *    NEVER commit a real debug token; .env.local is in .gitignore (*.local).
 *
 * Rules:
 *  - No secrets in source: every value comes from import.meta.env.
 *  - initializeApp() is called at most once (module-level singleton).
 *  - Any initialisation error is caught and logged; it never crashes the app.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
} from 'firebase/app-check';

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

    // ── App Check ───────────────────────────────────────────────────────────
    // Must be initialised before getAI() so every AI request carries an
    // App Check token. Debug tokens are accepted for localhost development;
    // they must come from .env.local and must never be committed.
    const reCaptchaKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
    const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN as string | undefined;

    if (reCaptchaKey) {
      // Write the debug token to the global BEFORE initializeAppCheck so the
      // Firebase SDK picks it up. Only set when explicitly provided via env.
      if (debugToken) {
        // @ts-expect-error — Firebase App Check reads this global at startup.
        self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
      }
      initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaV3Provider(reCaptchaKey),
        isTokenAutoRefreshEnabled: true,
      });
    } else {
      // reCAPTCHA key not provided — log a warning but continue. Cloud AI
      // calls may fail with 403 if App Check enforcement is enabled in the
      // Firebase console. Add VITE_RECAPTCHA_SITE_KEY to .env.local to fix.
      console.warn(
        '[PocketBridge] VITE_RECAPTCHA_SITE_KEY is not set. ' +
        'Firebase App Check is not initialised; cloud AI calls may be blocked.',
      );
    }

    // ── AI Logic ────────────────────────────────────────────────────────────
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
