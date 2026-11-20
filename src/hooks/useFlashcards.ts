/**
 * useFlashcards — generates exactly five flashcards from a note with Chrome's
 * on-device LanguageModel (Prompt API).
 *
 * Rules (same as useExplainNote):
 *  - Never simulates a response and never falls back to a cloud provider.
 *  - Calls availability() first and only calls create() when it returns
 *    'available', so it can never start a model download.
 *  - Always destroys the session in `finally`.
 *  - Aborts in-flight work and ignores late results when the component
 *    unmounts (modal closed) or the note changes.
 *
 * Extra for flashcards:
 *  - Asks the model for JSON via `responseConstraint` (a JSON Schema). If the
 *    browser rejects that option the prompt is retried once without it.
 *  - The model's output is ALWAYS parsed and validated, whether or not the
 *    constraint was honoured. Anything that is not exactly five cards with a
 *    nonempty question and answer becomes an error, never a partial success.
 */
import { useState, useEffect, useCallback } from 'react';
import type {
  LanguageModelAvailabilityOptions,
  LanguageModelSession,
} from '../types/languageModel.d.ts';
import type { Note } from '../types';

export const FLASHCARD_COUNT = 5;

export type Flashcard = {
  question: string;
  answer: string;
};

export type FlashcardsStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'api-not-supported'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'error';

export type FlashcardsState = {
  status: FlashcardsStatus;
  /** Exactly FLASHCARD_COUNT validated cards, only when status === 'success'. */
  cards: Flashcard[] | null;
  /** Human-readable error, only when status === 'error'. */
  errorMessage: string | null;
};

type FlashcardsInput = Pick<Note, 'title' | 'content'>;

const CHECKING: FlashcardsState = { status: 'checking', cards: null, errorMessage: null };
const GENERATING: FlashcardsState = { status: 'generating', cards: null, errorMessage: null };

/** Same language options as useExplainNote / useAIDiagnostics. */
const MODEL_OPTIONS: LanguageModelAvailabilityOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

const SYSTEM_PROMPT = [
  "You create study flashcards from a student's note inside a note-taking app.",
  `Write exactly ${FLASHCARD_COUNT} flashcards.`,
  'Each flashcard has a short, specific question and a concise, correct answer of one to three sentences.',
  'Cover different ideas from the note and never repeat a question.',
  'Base every card on the note, using widely known background only to clarify.',
  'Do not invent facts the note does not support.',
  'Use plain text only inside the cards: no markdown symbols.',
  'Reply with JSON only, in exactly this shape and with nothing before or after it:',
  '{"flashcards":[{"question":"...","answer":"..."}]}',
].join(' ');

/** JSON Schema handed to the model via `responseConstraint`. */
const RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    flashcards: {
      type: 'array',
      minItems: FLASHCARD_COUNT,
      maxItems: FLASHCARD_COUNT,
      items: {
        type: 'object',
        properties: {
          question: { type: 'string', minLength: 1 },
          answer: { type: 'string', minLength: 1 },
        },
        required: ['question', 'answer'],
        additionalProperties: false,
      },
    },
  },
  required: ['flashcards'],
  additionalProperties: false,
};

function buildPrompt({ title, content }: FlashcardsInput): string {
  return `Title: ${title}\n\nNote:\n${content}\n\nCreate exactly ${FLASHCARD_COUNT} flashcards from this note.`;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parses JSON text, tolerating code fences or a sentence around the JSON. */
function parseJsonLoosely(raw: string): unknown {
  let text = raw.trim();

  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  if (fenced?.[1] !== undefined) text = fenced[1].trim();

  try {
    return JSON.parse(text);
  } catch {
    // Fall through: look for JSON embedded in surrounding prose.
  }

  const spans = [
    { open: '{', close: '}' },
    { open: '[', close: ']' },
  ]
    .map(({ open, close }) => ({ start: text.indexOf(open), end: text.lastIndexOf(close) }))
    .filter(({ start, end }) => start !== -1 && end > start)
    .sort((a, b) => a.start - b.start);

  for (const { start, end } of spans) {
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      // Try the next candidate.
    }
  }
  throw new Error('The model did not return valid JSON, so no flashcards could be read.');
}

/**
 * Validates raw model output. Returns exactly FLASHCARD_COUNT cards or throws
 * an Error whose message is safe to show to the user.
 */
export function parseFlashcards(raw: string): Flashcard[] {
  if (raw.trim() === '') {
    throw new Error('The model returned an empty response.');
  }

  const parsed = parseJsonLoosely(raw);
  const list = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.flashcards)
      ? (parsed.flashcards as unknown[])
      : null;

  if (list === null) {
    throw new Error('The model reply did not contain a list of flashcards.');
  }
  if (list.length !== FLASHCARD_COUNT) {
    throw new Error(
      `The model returned ${list.length} flashcard${list.length === 1 ? '' : 's'} instead of ${FLASHCARD_COUNT}.`,
    );
  }

  return list.map((item, i): Flashcard => {
    const question = isRecord(item) && typeof item.question === 'string' ? item.question.trim() : '';
    const answer = isRecord(item) && typeof item.answer === 'string' ? item.answer.trim() : '';
    if (question === '' || answer === '') {
      throw new Error(`Flashcard ${i + 1} is missing its question or its answer.`);
    }
    return { question, answer };
  });
}

/**
 * Prompts with `responseConstraint` first. If the browser rejects the option
 * (older Chrome builds), retries once without it; validation still applies.
 */
async function promptForFlashcards(
  session: LanguageModelSession,
  prompt: string,
  signal: AbortSignal,
): Promise<string> {
  try {
    return await session.prompt(prompt, { signal, responseConstraint: RESPONSE_SCHEMA });
  } catch (err) {
    signal.throwIfAborted();
    if (err instanceof Error && err.name === 'QuotaExceededError') throw err;
    return await session.prompt(prompt, { signal });
  }
}

/**
 * Runs one full generation cycle and RETURNS the final state. It never calls
 * setState itself, so the caller decides whether the result is still wanted.
 */
async function generateFlashcards(
  note: FlashcardsInput,
  signal: AbortSignal,
  onGenerating: () => void,
): Promise<FlashcardsState> {
  const api = window.LanguageModel;

  // ── Guard 1: API existence ───────────────────────────────────────────────
  if (typeof api === 'undefined') {
    return { status: 'api-not-supported', cards: null, errorMessage: null };
  }

  let session: Awaited<ReturnType<typeof api.create>> | undefined;
  try {
    if (note.content.trim() === '') {
      throw new Error('This note has no content to study. Add some text and try again.');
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
        return { status: availability, cards: null, errorMessage: null };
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
    signal.throwIfAborted();

    const text = await promptForFlashcards(session, buildPrompt(note), signal);
    signal.throwIfAborted();

    // ── Validate: never report success for incomplete output ───────────────
    return { status: 'success', cards: parseFlashcards(text), errorMessage: null };
  } catch (err) {
    return { status: 'error', cards: null, errorMessage: toErrorMessage(err) };
  } finally {
    try {
      session?.destroy();
    } catch {
      // A failed destroy must not mask the real result.
    }
  }
}

export function useFlashcards(note: FlashcardsInput) {
  const { title, content } = note;
  const [state, setState] = useState<FlashcardsState>(CHECKING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void generateFlashcards({ title, content }, signal, () => {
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
