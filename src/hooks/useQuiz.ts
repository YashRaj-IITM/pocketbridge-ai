/**
 * useQuiz — generates exactly five multiple-choice questions from a note using
 * Firebase AI Logic with InferenceMode.PREFER_ON_DEVICE.
 *
 * The Firebase SDK owns both paths:
 *  - On-device: SDK's ChromeAdapter calls Chrome's Gemini Nano with
 *               grammar-guided decoding (responseConstraint: FIXED_FIELD_QUIZ_SCHEMA).
 *  - Cloud:     SDK falls back to the configured Gemini cloud model with
 *               structured JSON output (responseMimeType + responseJsonSchema).
 *
 * JSON output:
 *  - On-device uses FIXED_FIELD_QUIZ_SCHEMA (q1..q5 with option1..option4 and correctIndex).
 *  - Cloud path uses responseJsonSchema to request structured array output.
 *  - parseQuiz() validates and normalizes output from both paths before accepting it.
 *  - Anything that is not exactly five valid questions is an error.
 *  - Options are shuffled per-question after parsing (correctIndex updated).
 *
 * Rules:
 *  - Never simulates a response.
 *  - Never triggers a Gemini Nano download on page load.
 *  - Aborts in-flight work when the component unmounts.
 */
import { useState, useEffect, useCallback } from 'react';
import type { Note, SavedQuizAttempt } from '../types';
import { generateContent } from '../lib/hybridAI';
import { isCloudAIAvailable } from '../lib/firebase';
import { isAbortError } from '../lib/abortUtils';
import type { InferenceSource } from './useExplainNote';
import {
  QUIZ_QUESTION_COUNT,
  QUIZ_OPTION_COUNT,
  parseQuiz,
  QuizParseError,
  QUIZ_ON_DEVICE_OPTIONS,
  FIXED_FIELD_QUIZ_SCHEMA,
  validateQuizQuestions,
  type QuizQuestion,
  type QuizParseErrorCode,
} from '../lib/quizParser';

export {
  QUIZ_QUESTION_COUNT,
  QUIZ_OPTION_COUNT,
  parseQuiz,
  QuizParseError,
  FIXED_FIELD_QUIZ_SCHEMA,
  validateQuizQuestions,
  type QuizQuestion,
  type QuizParseErrorCode,
};

export type QuizStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'unavailable'
  | 'error';

export type QuizErrorCategory =
  | 'inference_failed'
  | 'empty_response'
  | 'json_parse_error'
  | 'invalid_question_count'
  | 'missing_fields'
  | 'invalid_index'
  | 'duplicate_options'
  | 'duplicate_questions'
  | 'corrupted_text'
  | 'unknown';

export type QuizState = {
  status: QuizStatus;
  questions: QuizQuestion[] | null;
  errorMessage: string | null;
  /** Which inference path produced the result. */
  source: InferenceSource;
  errorCategory?: QuizErrorCategory | null;
};

type QuizInput = Pick<Note, 'title' | 'content'>;

const CHECKING: QuizState = { status: 'checking', questions: null, errorMessage: null, source: null, errorCategory: null };
const GENERATING: QuizState = { status: 'generating', questions: null, errorMessage: null, source: null, errorCategory: null };

const SYSTEM_PROMPT = [
  'Create exactly 5 distinct multiple-choice study questions based on the note.',
  'Cover different concepts from the note and do not invent facts.',
  'Write questions and choices concisely.',
  'For each question provide: the question, the single factually correct answer, and 3 plausible but incorrect distractors (distractor1, distractor2, distractor3).',
  'All 4 choices (answer and distractors) must be of the exact same semantic type or category asked for in the question (e.g. if asking for a molecule, all choices must be molecules; if asking for a process, all choices must be processes; never mix different categories).',
  'Write strictly the text of each choice. Never include schema keys, quotation marks, or field names (such as distractor1, distractor2, distractor3, answer, question) inside the text values.',
  'Ensure the distractors are distinct and non-overlapping. Never output duplicate options.',
  'Never generate numeric answer indices or pointers.',
  'Reply strictly in JSON with keys q1 through q5:',
  '{"q1":{"question":"...","answer":"...","distractor1":"...","distractor2":"...","distractor3":"..."},"q2":{...},"q3":{...},"q4":{...},"q5":{...}}',
].join(' ');

/**
 * JSON Schema for the cloud response path.
 * Used as responseJsonSchema on the cloud path (requires responseMimeType:
 * 'application/json').
 */
const QUIZ_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      minItems: QUIZ_QUESTION_COUNT,
      maxItems: QUIZ_QUESTION_COUNT,
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: {
            type: 'array',
            minItems: QUIZ_OPTION_COUNT,
            maxItems: QUIZ_OPTION_COUNT,
            items: { type: 'string' },
          },
          correctIndex: { type: 'integer', minimum: 0, maximum: 3 },
        },
        required: ['question', 'options', 'correctIndex'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
};

/** GenerationConfig for cloud path: JSON structured output. */
const QUIZ_GENERATION_CONFIG = {
  responseMimeType: 'application/json',
  responseJsonSchema: QUIZ_JSON_SCHEMA,
} as const;

function buildPrompt({ title, content }: QuizInput): string {
  return `${SYSTEM_PROMPT}\n\nTitle: ${title}\n\nNote:\n${content}\n\nCreate exactly 5 multiple-choice questions.`;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err;
  return 'Unknown error';
}

function shuffleQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  return questions.map((q) => {
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return {
      question: q.question,
      options: order.map((i) => q.options[i]!),
      correctIndex: order.indexOf(q.correctIndex),
    };
  });
}

async function generateQuiz(
  note: QuizInput,
  signal: AbortSignal,
  onGenerating: () => void,
): Promise<QuizState> {
  if (!note.content.trim()) {
    return {
      status: 'error',
      questions: null,
      errorMessage: 'This note has no content to quiz you on.',
      source: null,
    };
  }

  if (!isCloudAIAvailable()) {
    return {
      status: 'unavailable',
      questions: null,
      errorMessage:
        'AI features are currently unavailable. Check your connection or use a supported browser with on-device Gemini Nano.',
      source: null,
    };
  }

  signal.throwIfAborted();
  onGenerating();

  const startTime = performance.now();
  let inferenceMs = 0;
  let parseMs = 0;
  let rawText: string;
  let src: InferenceSource = null;

  try {
    const infStart = performance.now();
    const result = await generateContent(
      buildPrompt(note),
      signal,
      QUIZ_GENERATION_CONFIG,
      QUIZ_ON_DEVICE_OPTIONS,
    );
    inferenceMs = Math.round(performance.now() - infStart);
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
      questions: null,
      errorMessage: toErrorMessage(err),
      source: null,
      errorCategory: 'inference_failed',
    };
  }

  // Parse and validate quiz — preserves inference source for diagnostics if parsing fails
  try {
    const parseStart = performance.now();
    const parsed = parseQuiz(rawText);
    parseMs = Math.round(performance.now() - parseStart);
    const totalMs = Math.round(performance.now() - startTime);

    if (import.meta.env.DEV) {
      console.debug('[useQuiz] Quiz generation completed:', {
        source: src,
        totalMs,
        inferenceMs,
        parseMs,
      });
    }

    return {
      status: 'success',
      questions: shuffleQuestions(parsed),
      errorMessage: null,
      source: src,
      errorCategory: null,
    };
  } catch (err) {
    signal.throwIfAborted();
    let errorCategory: QuizErrorCategory = 'unknown';
    let errorMessage = toErrorMessage(err);
    if (err instanceof QuizParseError) {
      switch (err.code) {
        case 'EMPTY_RESPONSE':
          errorCategory = 'empty_response';
          break;
        case 'INVALID_JSON':
        case 'NOT_AN_OBJECT':
          errorCategory = 'json_parse_error';
          break;
        case 'INVALID_QUESTION_COUNT':
          errorCategory = 'invalid_question_count';
          break;
        case 'MISSING_FIELDS':
        case 'EMPTY_TEXT':
          errorCategory = 'missing_fields';
          break;
        case 'INVALID_INDEX':
          errorCategory = 'invalid_index';
          break;
        case 'DUPLICATE_OPTIONS':
          errorCategory = 'duplicate_options';
          break;
        case 'DUPLICATE_QUESTIONS':
          errorCategory = 'duplicate_questions';
          break;
        case 'CORRUPTED_TEXT':
          errorCategory = 'corrupted_text';
          errorMessage =
            'The quiz choices contained invalid formatting fragments. Please retry to generate a fresh quiz.';
          break;
      }
    }
    return {
      status: 'error',
      questions: null,
      errorMessage,
      source: src,
      errorCategory,
    };
  }
}

export function useQuiz(
  note: QuizInput & { id?: string; updatedAt?: number },
  initialSaved?: SavedQuizAttempt | null,
) {
  const { title, content } = note;
  const isCorruptedInitial = Boolean(
    initialSaved && !validateQuizQuestions(initialSaved.questions).valid,
  );

  const [state, setState] = useState<QuizState>(() => {
    if (initialSaved) {
      const validation = validateQuizQuestions(initialSaved.questions);
      if (validation.valid) {
        const src: InferenceSource =
          initialSaved.source === 'on-device' ? 'on-device'
          : initialSaved.source === 'cloud' ? 'cloud'
          : null;
        return {
          status: 'success',
          questions: initialSaved.questions,
          errorMessage: null,
          source: src,
          errorCategory: null,
        };
      }
      return {
        status: 'error',
        questions: null,
        errorMessage:
          'The saved quiz contained formatting fragments. Tap Try again to generate a fresh quiz.',
        source: null,
        errorCategory: 'corrupted_text',
      };
    }
    return CHECKING;
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Zero AI calls when displaying valid saved quiz without user regenerate gesture
    const hasValidInitial = Boolean(
      initialSaved && validateQuizQuestions(initialSaved.questions).valid,
    );
    if (attempt === 0 && hasValidInitial) {
      return;
    }

    // Never trigger silent AI generation when opening a corrupted saved quiz.
    // Preserve cloud-processing disclosure and require an explicit retry action from the student.
    if (attempt === 0 && isCorruptedInitial) {
      return;
    }

    let active = true;
    const controller = new AbortController();
    const { signal } = controller;

    void generateQuiz({ title, content }, signal, () => {
      if (active && !signal.aborted) setState(GENERATING);
    })
      .then((next) => {
        if (active && !signal.aborted) setState(next);
      })
      .catch((err: unknown) => {
        if (!active || signal.aborted || isAbortError(err)) return;
        setState({
          status: 'error',
          questions: null,
          errorMessage: toErrorMessage(err),
          source: null,
          errorCategory: 'unknown',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [title, content, attempt, initialSaved, isCorruptedInitial]);

  const isBusy = state.status === 'checking' || state.status === 'generating';
  const regenerate = useCallback(() => {
    if (isBusy) return;
    setState(CHECKING);
    setAttempt((n) => n + 1);
  }, [isBusy]);

  const isFromSaved =
    attempt === 0 &&
    Boolean(initialSaved && validateQuizQuestions(initialSaved.questions).valid) &&
    state.status === 'success';

  return { state, isBusy, regenerate, isFromSaved };
}
