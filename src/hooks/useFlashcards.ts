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
import type { Note, SavedFlashcardDeck, SavedProvenance } from '../types';
import { generateContent } from '../lib/hybridAI';
import { isCloudAIAvailable } from '../lib/firebase';
import { isAbortError } from '../lib/abortUtils';
import { updateStudyMaterialForNote } from '../lib/storage';
import type { InferenceSource } from './useExplainNote';
import {
  FLASHCARD_COUNT,
  parseFlashcards,
  FlashcardParseError,
  FIXED_FIELD_SCHEMA,
  validateFlashcards,
  type Flashcard,
} from '../lib/flashcardParser';

export { FLASHCARD_COUNT, parseFlashcards, validateFlashcards, type Flashcard };

export type FlashcardsStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'unavailable'
  | 'error';

export type FlashcardsErrorCategory =
  | 'inference_failed'
  | 'empty_response'
  | 'json_parse_error'
  | 'invalid_card_count'
  | 'missing_fields'
  | 'corrupted_text'
  | 'unknown';

export type FlashcardsState = {
  status: FlashcardsStatus;
  /** Exactly FLASHCARD_COUNT validated cards, only when status === 'success'. */
  cards: Flashcard[] | null;
  /** Human-readable error, only when status === 'error'. */
  errorMessage: string | null;
  /** Which inference path produced the result. */
  source: InferenceSource;
  /** Privacy-safe diagnostic failure category (never contains note or prompt content). */
  errorCategory?: FlashcardsErrorCategory | null;
};

type FlashcardsInput = Pick<Note, 'title' | 'content'>;

const CHECKING: FlashcardsState = { status: 'checking', cards: null, errorMessage: null, source: null, errorCategory: null };
const GENERATING: FlashcardsState = { status: 'generating', cards: null, errorMessage: null, source: null, errorCategory: null };

const SYSTEM_PROMPT = [
  "You create study flashcards from a student's note inside a note-taking app.",
  `Write exactly ${FLASHCARD_COUNT} flashcards labeled card1, card2, card3, card4, and card5.`,
  'Each flashcard must have a short, specific question and one short sentence per answer.',
  'Cover different ideas from the note and never repeat a question.',
  'Base every card on the note, using widely known background only to clarify.',
  'Do not invent facts the note does not support.',
  'Use plain text only inside questions and answers: no markdown formatting.',
  'Write strictly the question and answer text. Never include schema keys or quotation marks (such as front, back, question, answer) inside the text values.',
  'Output strictly valid RFC 8259 JSON. Do not include markdown code fences, commentary, or text before or after the JSON.',
  'Always escape double quotes inside text with a backslash. Do not use trailing commas.',
  'Reply strictly in JSON shape with keys card1 through card5:',
  '{"card1":{"question":"...","answer":"..."},"card2":{"question":"...","answer":"..."},"card3":{"question":"...","answer":"..."},"card4":{"question":"...","answer":"..."},"card5":{"question":"...","answer":"..."}}',
].join(' ');

/**
 * JSON Schema for the cloud response path.
 * Cloud Gemini uses responseJsonSchema via FLASHCARDS_CLOUD_CONFIG.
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
 * GenerationConfig for the cloud fallback path: requests JSON output constrained by
 * FLASHCARDS_JSON_SCHEMA via responseJsonSchema.
 */
const FLASHCARDS_CLOUD_CONFIG = {
  responseMimeType: 'application/json',
  responseJsonSchema: FLASHCARDS_JSON_SCHEMA,
} as const;

/**
 * Prompt options for on-device Gemini Nano: grammar-constrained to
 * exactly five required properties (card1..card5) via FIXED_FIELD_SCHEMA.
 */
const FLASHCARDS_ON_DEVICE_OPTIONS = {
  responseConstraint: FIXED_FIELD_SCHEMA,
} as const;

function buildPrompt({ title, content }: FlashcardsInput): string {
  return `${SYSTEM_PROMPT}\n\nTitle: ${title}\n\nNote:\n${content}\n\nCreate exactly ${FLASHCARD_COUNT} flashcards from this note.`;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err;
  return 'Unknown error';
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
        'AI features are currently unavailable. Check your connection or use a supported browser with on-device Gemini Nano.',
      source: null,
    };
  }

  signal.throwIfAborted();
  onGenerating();

  let src: InferenceSource = null;
  let rawText = '';

  try {
    const result = await generateContent(
      buildPrompt(note),
      signal,
      FLASHCARDS_CLOUD_CONFIG,
      FLASHCARDS_ON_DEVICE_OPTIONS,
    );
    signal.throwIfAborted();

    if (!result || !result.text) {
      throw new Error('The model returned an empty response.');
    }

    src =
      result.source === 'on_device' ? 'on-device'
      : result.source === 'in_cloud' ? 'cloud'
      : null;

    rawText = result.text;
  } catch (err) {
    signal.throwIfAborted();
    return {
      status: 'error',
      cards: null,
      errorMessage: toErrorMessage(err),
      source: null,
      errorCategory: 'inference_failed',
    };
  }

  // Parse and validate flashcards — preserves inference source for diagnostics if parsing fails
  try {
    const cards = parseFlashcards(rawText);
    return {
      status: 'success',
      cards,
      errorMessage: null,
      source: src,
      errorCategory: null,
    };
  } catch (err) {
    signal.throwIfAborted();
    let errorCategory: FlashcardsErrorCategory = 'unknown';
    if (err instanceof FlashcardParseError) {
      switch (err.code) {
        case 'EMPTY_RESPONSE':
          errorCategory = 'empty_response';
          break;
        case 'INVALID_JSON':
        case 'NOT_A_LIST':
          errorCategory = 'json_parse_error';
          break;
        case 'INVALID_CARD_COUNT':
          errorCategory = 'invalid_card_count';
          break;
        case 'MISSING_FIELDS':
          errorCategory = 'missing_fields';
          break;
        case 'CORRUPTED_TEXT':
          errorCategory = 'corrupted_text';
          break;
      }
    }
    return {
      status: 'error',
      cards: null,
      errorMessage: toErrorMessage(err),
      source: src,
      errorCategory,
    };
  }
}

export function useFlashcards(
  note: FlashcardsInput & { id?: string; updatedAt?: number },
  initialSaved?: SavedFlashcardDeck | null,
) {
  const { title, content, id: noteId, updatedAt: noteUpdatedAt } = note;
  const isCorruptedInitial = Boolean(
    initialSaved && !validateFlashcards(initialSaved.cards).valid,
  );

  const [state, setState] = useState<FlashcardsState>(() => {
    if (initialSaved) {
      const validation = validateFlashcards(initialSaved.cards);
      if (validation.valid) {
        const src: InferenceSource =
          initialSaved.source === 'on-device' ? 'on-device'
          : initialSaved.source === 'cloud' ? 'cloud'
          : null;
        return {
          status: 'success',
          cards: initialSaved.cards,
          errorMessage: null,
          source: src,
          errorCategory: null,
        };
      }
      return {
        status: 'error',
        cards: null,
        errorMessage:
          'The saved flashcards contained formatting fragments. Tap Try again to generate a fresh deck.',
        source: null,
        errorCategory: 'corrupted_text',
      };
    }
    return CHECKING;
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Zero AI calls when displaying saved flashcards without user regenerate gesture
    const hasValidInitial = Boolean(
      initialSaved && validateFlashcards(initialSaved.cards).valid,
    );
    if (attempt === 0 && hasValidInitial) {
      return;
    }

    // Never trigger silent AI generation when opening corrupted saved flashcards.
    // Preserve cloud-processing disclosure and require an explicit retry action from the student.
    if (attempt === 0 && isCorruptedInitial) {
      return;
    }

    let active = true;
    const controller = new AbortController();
    const { signal } = controller;

    void generateFlashcards({ title, content }, signal, () => {
      if (active && !signal.aborted) setState(GENERATING);
    })
      .then((next) => {
        if (active && !signal.aborted) {
          setState(next);
          if (next.status === 'success' && next.cards && noteId) {
            const savedSource: SavedProvenance =
              next.source === 'on-device' ? 'on-device'
              : next.source === 'cloud' ? 'cloud'
              : 'unknown';
            updateStudyMaterialForNote(
              noteId,
              {
                flashcards: {
                  cards: next.cards,
                  source: savedSource,
                  generatedAt: Date.now(),
                  sourceNoteUpdatedAt: noteUpdatedAt ?? Date.now(),
                },
              },
              { requireActiveNote: true }
            );
          }
        }
      })
      .catch((err: unknown) => {
        if (!active || signal.aborted || isAbortError(err)) return;
        setState({
          status: 'error',
          cards: null,
          errorMessage: toErrorMessage(err),
          source: null,
          errorCategory: 'unknown',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [title, content, attempt, initialSaved, isCorruptedInitial, noteId, noteUpdatedAt]);

  const isBusy = state.status === 'checking' || state.status === 'generating';
  const regenerate = useCallback(() => {
    if (isBusy) return;
    setState(CHECKING);
    setAttempt((n) => n + 1);
  }, [isBusy]);

  const isFromSaved =
    attempt === 0 &&
    Boolean(initialSaved && validateFlashcards(initialSaved.cards).valid) &&
    state.status === 'success';

  return { state, isBusy, regenerate, isFromSaved };
}
