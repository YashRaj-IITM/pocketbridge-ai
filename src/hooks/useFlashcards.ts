/**
 * useFlashcards — generates exactly five flashcards from a note using genuine
 * hybrid AI inference: Chrome's on-device Gemini Nano via the Prompt API first,
 * with automatic fallback to Firebase AI Logic (Gemini in the cloud).
 *
 * Inference path priority:
 *  1. Chrome Prompt API (window.LanguageModel) — on-device, never triggers download.
 *  2. Firebase AI Logic hybrid (InferenceMode.PREFER_ON_DEVICE) — SDK tries on-device
 *     first via ChromeAdapter, then Gemini 2.0 Flash in the cloud.
 *  3. Neither available → status 'api-not-supported'.
 *
 * Rules:
 *  - Never simulates a response.
 *  - Never starts a Gemini Nano download.
 *  - Always destroys the Prompt API session in `finally`.
 *  - Aborts in-flight work when the component unmounts.
 *  - Validates JSON output from both paths before accepting it.
 */
import { useState, useEffect, useCallback } from 'react';
import type {
  LanguageModelAvailabilityOptions,
  LanguageModelSession,
} from '../types/languageModel.d.ts';
import type { Note } from '../types';
import { generateContent } from '../lib/hybridAI';
import { isCloudAIAvailable } from '../lib/firebase';
import type { InferenceSource } from './useExplainNote';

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
  /** Which inference path produced the result. */
  source: InferenceSource;
};

type FlashcardsInput = Pick<Note, 'title' | 'content'>;

const CHECKING: FlashcardsState = { status: 'checking', cards: null, errorMessage: null, source: null };
const GENERATING: FlashcardsState = { status: 'generating', cards: null, errorMessage: null, source: null };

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

function parseJsonLoosely(raw: string): unknown {
  let text = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  if (fenced?.[1] !== undefined) text = fenced[1].trim();
  try { return JSON.parse(text); } catch { /* fall through */ }
  const spans = [
    { open: '{', close: '}' },
    { open: '[', close: ']' },
  ]
    .map(({ open, close }) => ({ start: text.indexOf(open), end: text.lastIndexOf(close) }))
    .filter(({ start, end }) => start !== -1 && end > start)
    .sort((a, b) => a.start - b.start);
  for (const { start, end } of spans) {
    try { return JSON.parse(text.slice(start, end + 1)); } catch { /* try next */ }
  }
  throw new Error('The model did not return valid JSON, so no flashcards could be read.');
}

export function parseFlashcards(raw: string): Flashcard[] {
  if (raw.trim() === '') throw new Error('The model returned an empty response.');
  const parsed = parseJsonLoosely(raw);
  const list = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.flashcards)
      ? (parsed.flashcards as unknown[])
      : null;
  if (list === null) throw new Error('The model reply did not contain a list of flashcards.');
  if (list.length !== FLASHCARD_COUNT) {
    throw new Error(
      `The model returned ${list.length} flashcard${list.length === 1 ? '' : 's'} instead of ${FLASHCARD_COUNT}.`,
    );
  }
  return list.map((item, i): Flashcard => {
    const question = isRecord(item) && typeof item.question === 'string' ? item.question.trim() : '';
    const answer = isRecord(item) && typeof item.answer === 'string' ? item.answer.trim() : '';
    if (question === '' || answer === '') throw new Error(`Flashcard ${i + 1} is missing its question or answer.`);
    return { question, answer };
  });
}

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

async function generateFlashcards(
  note: FlashcardsInput,
  signal: AbortSignal,
  onGenerating: () => void,
): Promise<FlashcardsState> {
  if (note.content.trim() === '') {
    return { status: 'error', cards: null, errorMessage: 'This note has no content to study. Add some text and try again.', source: null };
  }

  const promptApi = window.LanguageModel;

  // ── Path 1: Chrome Prompt API (on-device Gemini Nano) ────────────────────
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
        signal.throwIfAborted();
        const text = await promptForFlashcards(session, buildPrompt(note), signal);
        signal.throwIfAborted();
        return { status: 'success', cards: parseFlashcards(text), errorMessage: null, source: 'on-device' };
      } catch (err) {
        signal.throwIfAborted();
        return { status: 'error', cards: null, errorMessage: toErrorMessage(err), source: null };
      } finally {
        try { session?.destroy(); } catch { /* Ignore cleanup errors. */ }
      }
    }

    if (!isCloudAIAvailable()) {
      if (availability === 'downloadable' || availability === 'downloading' || availability === 'unavailable') {
        return { status: availability, cards: null, errorMessage: null, source: null };
      }
    }
  }

  // ── Path 2: Firebase AI Logic hybrid ─────────────────────────────────────
  if (isCloudAIAvailable()) {
    try {
      onGenerating();
      const fullPrompt = `${SYSTEM_PROMPT}\n\n${buildPrompt(note)}`;
      const result = await generateContent(fullPrompt, signal);
      signal.throwIfAborted();
      if (!result || !result.text) throw new Error('The cloud model returned an empty response.');
      const src: InferenceSource = result.source === 'on_device' ? 'on-device' : 'cloud';
      return { status: 'success', cards: parseFlashcards(result.text), errorMessage: null, source: src };
    } catch (err) {
      signal.throwIfAborted();
      return { status: 'error', cards: null, errorMessage: toErrorMessage(err), source: null };
    }
  }

  // ── Path 3: Neither available ─────────────────────────────────────────────
  return { status: 'api-not-supported', cards: null, errorMessage: null, source: null };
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
