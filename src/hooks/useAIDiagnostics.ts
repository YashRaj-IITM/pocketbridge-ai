/**
 * useAIDiagnostics — detects Chrome's on-device LanguageModel API availability.
 *
 * Rules:
 *  - Never simulates a result.
 *  - Never triggers a model download automatically.
 *  - Handles all error paths without crashing the application.
 *  - Only runs when the user clicks "Check AI Availability".
 */
import { useState, useCallback } from 'react';
import type { LanguageModelAvailability } from '../types/languageModel.d.ts';

export type DiagnosticStatus =
  | 'idle'
  | 'checking'
  | 'api-not-supported'
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'error';

export type DiagnosticResult = {
  status: DiagnosticStatus;
  /** Raw string returned by LanguageModel.availability(), if any */
  rawValue: string | null;
  /** Human-readable error message, if status === 'error' */
  errorMessage: string | null;
  /** ISO timestamp of last check */
  checkedAt: string | null;
};

const INITIAL: DiagnosticResult = {
  status: 'idle',
  rawValue: null,
  errorMessage: null,
  checkedAt: null,
};

/**
 * Options we pass to availability() — asking for English text I/O.
 * This matches what we'll use when the AI features go live.
 */
const AVAILABILITY_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

export function useAIDiagnostics() {
  const [result, setResult] = useState<DiagnosticResult>(INITIAL);

  const check = useCallback(async () => {
    setResult({ status: 'checking', rawValue: null, errorMessage: null, checkedAt: null });

    // ── Guard 1: API existence check ───────────────────────────────────────
    if (typeof window.LanguageModel === 'undefined') {
      setResult({
        status: 'api-not-supported',
        rawValue: null,
        errorMessage: null,
        checkedAt: new Date().toISOString(),
      });
      return;
    }

    // ── Guard 2: Call availability() safely ────────────────────────────────
    try {
      const availability = await window.LanguageModel.availability(AVAILABILITY_OPTIONS);

      // Validate the returned value is one of the known states
      const knownStates: LanguageModelAvailability[] = [
        'available',
        'downloadable',
        'downloading',
        'unavailable',
      ];

      const mappedStatus: DiagnosticStatus = knownStates.includes(
        availability as LanguageModelAvailability
      )
        ? (availability as DiagnosticStatus)
        : 'error';

      setResult({
        status: mappedStatus,
        rawValue: String(availability),
        errorMessage:
          mappedStatus === 'error'
            ? `Unexpected value from API: "${availability}"`
            : null,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
          ? err
          : 'Unknown error';

      setResult({
        status: 'error',
        rawValue: null,
        errorMessage: message,
        checkedAt: new Date().toISOString(),
      });
    }
  }, []);

  const reset = useCallback(() => setResult(INITIAL), []);

  return { result, check, reset };
}
