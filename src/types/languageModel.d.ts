/**
 * Type declarations for Chrome's built-in LanguageModel API (Prompt API).
 *
 * This API is an origin trial / flag-gated feature in Chrome 127+.
 * It is NOT part of any W3C standard or TypeScript lib yet, so we declare it
 * here as an ambient module-augmentation.
 *
 * References:
 *   https://developer.chrome.com/docs/ai/built-in
 *   https://github.com/explainers-by-googlers/prompt-api
 *
 * Availability values (Chrome 127+ Prompt API):
 *   "available"    — model is on-device and ready
 *   "downloadable" — supported, model not yet downloaded
 *   "downloading"  — model download in progress
 *   "unavailable"  — hardware / policy / version incompatible
 */

export type LanguageModelAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable';

export interface LanguageModelAvailabilityOptions {
  /** BCP-47 language tags for expected inputs, e.g. [{ type: 'text', languages: ['en'] }] */
  expectedInputs?: Array<{ type: string; languages?: string[] }>;
  /** BCP-47 language tags for expected outputs, e.g. [{ type: 'text', languages: ['en'] }] */
  expectedOutputs?: Array<{ type: string; languages?: string[] }>;
}

export interface LanguageModelAPI {
  availability(options?: LanguageModelAvailabilityOptions): Promise<LanguageModelAvailability>;
}

declare global {
  interface Window {
    /**
     * Chrome built-in LanguageModel (Prompt API).
     * Present only in Chrome 127+ with the flag / origin trial enabled.
     * Always guard with: typeof window.LanguageModel !== 'undefined'
     */
    LanguageModel?: LanguageModelAPI;
  }
}
