/**
 * Firebase initialisation — lazy and fault-tolerant.
 *
 * The app works fully offline without any Firebase credentials. When all six
 * VITE_FIREBASE_* environment variables are present the Firebase app, App Check,
 * and AI Logic service are initialised exactly once; otherwise exports are
 * null and callers surface a "cloud unavailable" message.
 *
 * App Check:
 *  - Provider: ReCaptchaEnterpriseProvider for reCAPTCHA Enterprise / Fraud Defense.
 *  - Primary site key env: VITE_RECAPTCHA_ENTERPRISE_SITE_KEY (with backward-compatible
 *    fallback to VITE_RECAPTCHA_SITE_KEY).
 *  - Local development: debug tokens are assigned to self.FIREBASE_APPCHECK_DEBUG_TOKEN
 *    strictly when import.meta.env.DEV is true, before initializeAppCheck() is invoked.
 *    Supports an explicit token string from VITE_APPCHECK_DEBUG_TOKEN, or auto-generates
 *    a debug token if omitted/true. Debug tokens are never activated in production.
 *
 * Rules:
 *  - No secrets in source: every value comes from import.meta.env.
 *  - initializeApp() is called at most once (module-level singleton).
 *  - App Check initialization is isolated so any setup error never prevents
 *    Firebase app or on-device AI Logic from operating.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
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
let appCheck: AppCheck | null = null;

try {
  const config = readConfig();
  if (config) {
    firebaseApp = initializeApp(config);

    // ── App Check (reCAPTCHA Enterprise / Fraud Defense) ────────────────────
    // Must be initialised before getAI() so subsequent cloud requests include
    // the X-Firebase-AppCheck token header.
    // Supports VITE_RECAPTCHA_ENTERPRISE_SITE_KEY with fallback to VITE_RECAPTCHA_SITE_KEY.
    const enterpriseSiteKey =
      (import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY as string | undefined) ??
      (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined);

    if (enterpriseSiteKey) {
      try {
        // Debug token support for local development on localhost.
        // Strictly guarded: NEVER activated in production builds.
        if (typeof self !== 'undefined' && import.meta.env.DEV) {
          const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN as string | undefined;
          if (debugToken === 'false') {
            // Explicitly disabled debug mode
          } else if (debugToken && debugToken !== 'true') {
            // Explicit debug token configured in .env.local
            // @ts-expect-error — Firebase App Check reads this global at startup.
            self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
          } else {
            // Auto-generate debug token on localhost (printed to browser console on first load)
            // @ts-expect-error — Firebase App Check reads this global at startup.
            self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
          }
        }

        appCheck = initializeAppCheck(firebaseApp, {
          provider: new ReCaptchaEnterpriseProvider(enterpriseSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (appCheckInitErr) {
        // App Check setup error is caught independently so Firebase app and
        // on-device AI logic can still function offline.
        // Note: Asynchronous token exchange/network errors occur later during runtime requests.
        console.warn('[PocketBridge] App Check initialization failed:', appCheckInitErr);
        appCheck = null;
      }
    } else {
      console.warn(
        '[PocketBridge] Neither VITE_RECAPTCHA_ENTERPRISE_SITE_KEY nor VITE_RECAPTCHA_SITE_KEY is set. ' +
        'Firebase App Check is not initialized; cloud AI calls may fail if App Check enforcement is enabled.',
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
  appCheck = null;
}

/** The Firebase app instance, or null when credentials are not configured. */
export { firebaseApp };

/** The Firebase AI Logic service, or null when credentials are not configured. */
export { firebaseAI };

/** The Firebase App Check instance, or null when uninitialised. */
export { appCheck };

/** True when Firebase AI Logic is available for cloud inference. */
export function isCloudAIAvailable(): boolean {
  return firebaseAI !== null;
}

/** True when Firebase App Check has been initialised with a provider. */
export function isAppCheckConfigured(): boolean {
  return appCheck !== null;
}
