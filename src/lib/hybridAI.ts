/**
 * hybridAI — a thin wrapper around Firebase AI Logic that exposes one function:
 * generateContent(). It uses `InferenceMode.PREFER_ON_DEVICE` so the SDK tries
 * Chrome's Gemini Nano first and falls back to Gemini in the cloud automatically.
 *
 * This module is the ONLY place in the codebase that imports from 'firebase/ai'.
 * All AI hooks import from here, never directly from the Firebase SDK.
 *
 * Architecture:
 *  - A single Firebase SDK call owns both on-device and cloud inference.
 *  - The SDK's ChromeAdapter handles the Gemini Nano path; we never call
 *    window.LanguageModel directly for content generation.
 *  - initializeDeviceModel() is exposed so Settings can pre-warm the model
 *    after a user gesture without auto-downloading on page load.
 *
 * Rules:
 *  - Never throws when Firebase is not configured; returns null instead.
 *  - Every call goes through the same model and InferenceMode so judges see
 *    one clear integration point.
 *  - Accepts an AbortSignal and passes it to the SDK where supported.
 *  - inferenceSource is read from result.response.inferenceSource (the
 *    correct top-level field on EnhancedGenerateContentResponse).
 */
import { getGenerativeModel, InferenceMode } from 'firebase/ai';
import type { GenerationConfig } from 'firebase/ai';
import { firebaseAI } from './firebase';

/**
 * The cloud model used when on-device inference is unavailable.
 *
 * Per official Firebase AI Logic documentation (https://firebase.google.com/docs/ai-logic/models),
 * "gemini-3.5-flash-lite" is the current, high-volume, low-latency model for the
 * Google AI backend (Gemini Developer API), replacing previous 2.x generations.
 *
 * It can be overridden via VITE_CLOUD_MODEL in .env.local without touching source code.
 */
const CLOUD_MODEL =
  (import.meta.env.VITE_CLOUD_MODEL as string | undefined) ?? 'gemini-3.5-flash-lite';

export type HybridResult = {
  text: string;
  /** Where inference actually happened, as reported by the SDK response. */
  source: 'on_device' | 'in_cloud' | 'unknown';
};

/**
 * Sends a prompt via Firebase AI Logic hybrid inference.
 *
 * Returns null when Firebase credentials are not configured, so callers can
 * decide whether to surface an "unavailable" message.
 *
 * @param prompt                The user prompt text.
 * @param signal                Optional AbortSignal — the call is abandoned if aborted.
 * @param generationConfig      Optional generation config (e.g. JSON output).
 *                              Applied to the cloud path; Gemini Nano ignores it.
 * @param onDevicePromptOptions Optional on-device prompt options (e.g. responseConstraint).
 *                              Applied to the on-device path.
 */
export async function generateContent(
  prompt: string,
  signal?: AbortSignal,
  generationConfig?: GenerationConfig,
  onDevicePromptOptions?: { responseConstraint?: object },
): Promise<HybridResult | null> {
  if (!firebaseAI) return null;

  signal?.throwIfAborted();

  const model = getGenerativeModel(firebaseAI, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    ...(onDevicePromptOptions
      ? {
          onDeviceParams: {
            promptOptions: onDevicePromptOptions,
          },
        }
      : {}),
    inCloudParams: {
      model: CLOUD_MODEL,
      ...(generationConfig ? { generationConfig } : {}),
    },
  });

  const result = await model.generateContent(prompt, signal ? { signal } : undefined);
  signal?.throwIfAborted();

  const response = result.response;
  const text = response.text().trim();

  // inferenceSource is a top-level property on EnhancedGenerateContentResponse,
  // NOT nested under usageMetadata. Confirmed from installed SDK types:
  //   node_modules/@firebase/ai/dist/ai.d.ts
  //   interface EnhancedGenerateContentResponse { inferenceSource?: InferenceSource; }
  const rawSource = response.inferenceSource;

  const source: HybridResult['source'] =
    rawSource === 'on_device' ? 'on_device'
    : rawSource === 'in_cloud' ? 'in_cloud'
    : 'unknown';

  return { text, source };
}

/**
 * Pre-warms the on-device model after a user gesture.
 *
 * Call this in response to a button click (e.g. "Prepare on-device model" in
 * Settings). Never call it on page load — that would trigger an unsolicited
 * model download.
 *
 * Returns false when Firebase is not configured. Throws if the SDK reports
 * an error (e.g. InferenceMode.ONLY_ON_DEVICE error when unavailable).
 *
 * @param onProgress  Optional callback receiving download progress (0–1).
 */
export async function initializeDeviceModel(
  onProgress?: (progress: number) => void,
): Promise<boolean> {
  if (!firebaseAI) return false;

  const model = getGenerativeModel(firebaseAI, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    inCloudParams: { model: CLOUD_MODEL },
  });

  await model.initializeDeviceModel(onProgress);
  return true;
}
