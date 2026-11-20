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
 *
 * Only the surface PocketBridge actually uses is declared here:
 * availability(), create(), session.prompt() and session.destroy().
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

/** Roles accepted in `initialPrompts`. A 'system' prompt must come first. */
export type LanguageModelRole = 'system' | 'user' | 'assistant';

export interface LanguageModelInitialPrompt {
  role: LanguageModelRole;
  content: string;
}

export interface LanguageModelCreateOptions extends LanguageModelAvailabilityOptions {
  /** Seed the session with a system prompt and/or example turns. */
  initialPrompts?: LanguageModelInitialPrompt[];
  /** Aborting rejects create() with an AbortError and discards the session. */
  signal?: AbortSignal;
}

export interface LanguageModelPromptOptions {
  /** Aborting rejects prompt() with an AbortError. */
  signal?: AbortSignal;
  /** JSON Schema the response must conform to (structured output). */
  responseConstraint?: Record<string, unknown>;
}

export interface LanguageModelSession {
  /** Resolves with the model's full text response. */
  prompt(input: string, options?: LanguageModelPromptOptions): Promise<string>;
  /** Releases the session's resources. Always call when finished. */
  destroy(): void;
}

export interface LanguageModelAPI {
  availability(options?: LanguageModelAvailabilityOptions): Promise<LanguageModelAvailability>;
  /**
   * Creates a session. If the model is not yet downloaded this can START a
   * download, so PocketBridge only calls it after availability() === 'available'.
   */
  create(options?: LanguageModelCreateOptions): Promise<LanguageModelSession>;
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
