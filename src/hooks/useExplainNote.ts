/**
 * useExplainNote — generates an explanation of a note using genuine hybrid AI
 * inference: Chrome's on-device Gemini Nano via the Prompt API first, with
 * automatic fallback to Firebase AI Logic (Gemini in the cloud) when on-device
 * inference is unavailable or unconfigured.
 *
 * Inference path priority:
 *  1. Chrome Prompt API (window.LanguageModel) — Gemini Nano, fully on-device.
 *     Only runs when availability() === 'available'; never triggers a download.
 *  2. Firebase AI Logic hybrid (InferenceMode.PREFER_ON_DEVICE) — the SDK tries
 *     on-device via ChromeAdapter first, then falls back to Gemini 2.0 Flash in
 *     the cloud. Used when the Prompt API is absent or the model is not ready.
 *  3. Neither available → status 'api-not-supported' with a clear message.
 *
 * Rules:
 *  - Never simulates a response.
 *  - Never starts a Gemini Nano download (availability guard).
 *  - Always destroys the Prompt API session in `finally`.
 *  - Aborts in-flight work and ignores late results when the component unmounts.
 *  - Surfaces which inference path actually ran (on-device vs cloud).
 */
import { useState, useEffect, useCallback } from 'react';
import type { LanguageModelAvailabilityOptions } from '../types/languageModel.d.ts';
import type { Note } from '../types';
import { generateContent } from '../lib/hybridAI';
import { isCloudAIAvailable } from '../lib/firebase';

export type ExplainStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'api-not-supported'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'error';

/** Which inference path was used for this result. */
export type InferenceSource = 'on-device' | 'cloud' | null;

export type ExplainState = {
  status: ExplainStatus;
  /** The model's response, only when status === 'success'. */
  explanation: string | null;
  /** Human-readable error, only when status === 'error'. */
  errorMessage: string | null;
  /** Which inference path produced the result. */
  source: InferenceSource;
};

type ExplainInput = Pick<Note, 'title' | 'content'>;

const CHECKING: ExplainState = { status: 'checking', explanation: null, errorMessage: null, source: null };
const GENERATING: ExplainState = { status: 'generating', explanation: null, errorMessage: null, source: null };

/** Same language options as useAIDiagnostics, so both check the same thing. */
const MODEL_OPTIONS: LanguageModelAvailabilityOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

const SYSTEM_PROMPT = [
  'You are a patient tutor inside a note-taking app.',
  "Explain the student's note clearly in plain language.",
  'Start with a one-sentence summary, then walk through the key ideas step by step,',
  'define any jargon, and add a short example where it helps.',
  'Stick to what the note says plus widely known background knowledge.',
  'If the note is unclear or incomplete, say so instead of inventing facts.',
  'Use plain text only: no markdown symbols such as #, * or backticks.',
].join(' ');

function buildPrompt({ title, content }: ExplainInput): string {
  return `Title: ${title}\n\nNote:\n${content}\n\nExplain this note.`;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === 'QuotaExceededError') {
      return 'This note is too long for the on-device model. Try a shorter note.';
    }
    return err.message || err.name;
  }
  if (typeof err === 'string') return err;
  return 'Unknown error';
}

/**
 * Runs one full explain cycle and RETURNS the final state. It never calls
 * setState itself, so the caller decides whether the result is still wanted.
 */
async function generateExplanation(
  note: ExplainInput,
  signal: AbortSignal,
  onGenerating: () => void,
): Promise<ExplainState> {
  if (note.content.trim() === '') {
    return {
      status: 'error',
      explanation: null,
      errorMessage: 'This note has no content to explain. Add some text and try again.',
      source: null,
    };
  }

  const promptApi = window.LanguageModel;

  // ── Path 1: Chrome Prompt API (Gemini Nano, on-device) ───────────────────
  if (typeof promptApi !== 'undefined') {
    const availability = await promptApi.availability(MODEL_OPTIONS);
    signal.throwIfAborted();

    if (availability === 'available') {
      let session: Awaited<ReturnType<typeof promptApi.create>> | undefined;
      try {
        onGenerating();
        session = await promptApi.create({
          ...MODEL_OPTIONS,
          initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
          signal,
        });
        const text = await session.prompt(buildPrompt(note), { signal });
        if (text.trim() === '') throw new Error('The model returned an empty response.');
        return { status: 'success', explanation: text.trim(), errorMessage: null, source: 'on-device' };
      } catch (err) {
        signal.throwIfAborted();
        return { status: 'error', explanation: null, errorMessage: toErrorMessage(err), source: null };
      } finally {
        try { session?.destroy(); } catch { /* Ignore cleanup errors. */ }
      }
    }

    // Model not ready AND cloud is not configured → surface the specific state.
    if (!isCloudAIAvailable()) {
      if (availability === 'downloadable' || availability === 'downloading' || availability === 'unavailable') {
        return { status: availability, explanation: null, errorMessage: null, source: null };
      }
    }
    // Otherwise fall through to cloud path below.
  }

  // ── Path 2: Firebase AI Logic hybrid (PREFER_ON_DEVICE → cloud fallback) ─
  if (isCloudAIAvailable()) {
    try {
      onGenerating();
      const fullPrompt = `${SYSTEM_PROMPT}\n\n${buildPrompt(note)}`;
      const result = await generateContent(fullPrompt, signal);
      signal.throwIfAborted();
      if (!result || !result.text) throw new Error('The cloud model returned an empty response.');
      const src: InferenceSource = result.source === 'on_device' ? 'on-device' : 'cloud';
      return { status: 'success', explanation: result.text, errorMessage: null, source: src };
    } catch (err) {
      signal.throwIfAborted();
      return { status: 'error', explanation: null, errorMessage: toErrorMessage(err), source: null };
    }
  }

  // ── Path 3: Neither available ─────────────────────────────────────────────
  return { status: 'api-not-supported', explanation: null, errorMessage: null, source: null };
}

export function useExplainNote(note: ExplainInput) {
  const { title, content } = note;
  const [state, setState] = useState<ExplainState>(CHECKING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void generateExplanation({ title, content }, signal, () => {
      if (!signal.aborted) setState(GENERATING);
    }).then((next) => {
      if (!signal.aborted) setState(next);
    });

    return () => controller.abort();
  }, [title, content, attempt]);

  const isBusy = state.status === 'checking' || state.status === 'generating';

  const regenerate = useCallback(() => {
    if (isBusy) return;
    setState(CHECKING);
    setAttempt((n) => n + 1);
  }, [isBusy]);

  return { state, isBusy, regenerate };
}
