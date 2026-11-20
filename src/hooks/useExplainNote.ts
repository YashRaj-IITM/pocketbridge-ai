/**
 * useExplainNote — generates an explanation of a note with Chrome's on-device
 * LanguageModel (Prompt API).
 *
 * Rules:
 *  - Never simulates a response and never falls back to a cloud provider.
 *  - Calls availability() first and only calls create() when it returns
 *    'available', so it can never start a model download.
 *  - Always destroys the session in `finally`.
 *  - Aborts in-flight work and ignores late results when the component
 *    unmounts (modal closed) or the note changes.
 */
import { useState, useEffect, useCallback } from 'react';
import type { LanguageModelAvailabilityOptions } from '../types/languageModel.d.ts';
import type { Note } from '../types';

export type ExplainStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'api-not-supported'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'error';

export type ExplainState = {
  status: ExplainStatus;
  /** The model's response, only when status === 'success'. */
  explanation: string | null;
  /** Human-readable error, only when status === 'error'. */
  errorMessage: string | null;
};

type ExplainInput = Pick<Note, 'title' | 'content'>;

const CHECKING: ExplainState = { status: 'checking', explanation: null, errorMessage: null };
const GENERATING: ExplainState = { status: 'generating', explanation: null, errorMessage: null };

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
  const api = window.LanguageModel;

  // ── Guard 1: API existence ───────────────────────────────────────────────
  if (typeof api === 'undefined') {
    return { status: 'api-not-supported', explanation: null, errorMessage: null };
  }

  let session: Awaited<ReturnType<typeof api.create>> | undefined;
  try {
    if (note.content.trim() === '') {
      throw new Error('This note has no content to explain. Add some text and try again.');
    }

    // ── Guard 2: availability — never create() unless the model is ready ───
    const availability = await api.availability(MODEL_OPTIONS);
    signal.throwIfAborted();

    switch (availability) {
      case 'available':
        break;
      case 'downloadable':
      case 'downloading':
      case 'unavailable':
        return { status: availability, explanation: null, errorMessage: null };
      default:
        throw new Error(`Unexpected availability value from API: "${String(availability)}"`);
    }

    onGenerating();

    // ── Generate ───────────────────────────────────────────────────────────
    session = await api.create({
      ...MODEL_OPTIONS,
      initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
      signal,
    });
    const text = await session.prompt(buildPrompt(note), { signal });

    if (text.trim() === '') {
      throw new Error('The model returned an empty response.');
    }
    return { status: 'success', explanation: text.trim(), errorMessage: null };
  } catch (err) {
    return { status: 'error', explanation: null, errorMessage: toErrorMessage(err) };
  } finally {
    try {
      session?.destroy();
    } catch {
      // A failed destroy must not mask the real result.
    }
  }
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

    // Runs on unmount, on note change and before each retry: aborts in-flight
    // create()/prompt() and makes any late result a no-op.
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
