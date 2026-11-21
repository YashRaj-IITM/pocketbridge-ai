/**
 * useFlashcards — generates exactly five flashcards from a note using Firebase
 * AI Logic with InferenceMode.PREFER_ON_DEVICE.
 *
 * The Firebase SDK owns both paths:
 *  - On-device: SDK's ChromeAdapter calls Chrome's Gemini Nano.
 *  - Cloud:     SDK falls back to the configured Gemini cloud model with
 *               structured JSON output (responseMimeType + responseJsonSchema).
 *
 * JSON output:
 *  - The cloud path uses responseJsonSchema to request structured output.
 *  - parseFlashcards() validates both paths' output before accepting it.
 *  - Anything that is not exactly five valid cards is an error.
 *
 * Rules:
 *  - Never simulates a response.
 *  - Never triggers a Gemini Nano download on page load.
 *  - Aborts in-flight work when the component unmounts.
 *  - Validates JSON output from both paths before accepting it.
 */
import { useState, useEffect, useCallback } from 'react';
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

/**
 * JSON Schema for the flashcards response.
 * Used as responseJsonSchema on the cloud path (requires responseMimeType:
 * 'application/json') and as responseConstraint on the Prompt API path.
 */
const FLASHCARDS_JSON_SCHEMA: Record<string, unknown> = {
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

/**
 * GenerationConfig for the cloud path: request JSON output constrained by
 * FLASHCARDS_JSON_SCHEMA via responseJsonSchema (supported since firebase@13+).
 */
const FLASHCARDS_GENERATION_CONFIG = {
  responseMimeType: 'application/json',
  responseJsonSchema: FLASHCARDS_JSON_SCHEMA,
} as const;

function buildPrompt({ title, content }: FlashcardsInput): string {
  return `${SYSTEM_PROMPT}\n\nTitle: ${title}\n\nNote:\n${content}\n\nCreate exactly ${FLASHCARD_COUNT} flashcards from this note.`;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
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

async function generateFlashcards(
  note: FlashcardsInput,
  signal: AbortSignal,
  onGenerating: () => void,
): Promise<FlashcardsState> {
  if (note.content.trim() === '') {
    return {
      status: 'error',
      cards: null,
      errorMessage: 'This note has no content to study. Add some text and try again.',
      source: null,
    };
  }

  if (!isCloudAIAvailable()) {
    return {
      status: 'unavailable',
      cards: null,
      errorMessage:
        'Firebase AI Logic is not configured. Add Firebase credentials to .env.local to enable AI features.',
      source: null,
    };
  }

  signal.throwIfAborted();
  onGenerating();

  try {
    const result = await generateContent(
      buildPrompt(note),
      signal,
      FLASHCARDS_GENERATION_CONFIG,
    );
    signal.throwIfAborted();

    if (!result || !result.text) {
      throw new Error('The model returned an empty response.');
    }

    const src: InferenceSource =
      result.source === 'on_device' ? 'on-device'
      : result.source === 'in_cloud' ? 'cloud'
      : null;

    return {
      status: 'success',
      cards: parseFlashcards(result.text),
      errorMessage: null,
      source: src,
    };
  } catch (err) {
    signal.throwIfAborted();
    return { status: 'error', cards: null, errorMessage: toErrorMessage(err), source: null };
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
