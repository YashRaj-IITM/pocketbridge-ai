/**
 * useQuiz — generates exactly five multiple-choice questions from a note using
 * Firebase AI Logic with InferenceMode.PREFER_ON_DEVICE.
 *
 * The Firebase SDK owns both paths:
 *  - On-device: SDK's ChromeAdapter calls Chrome's Gemini Nano.
 *  - Cloud:     SDK falls back to the configured Gemini cloud model with
 *               structured JSON output (responseMimeType + responseJsonSchema).
 *
 * JSON output:
 *  - The cloud path uses responseJsonSchema to request structured output.
 *  - parseQuiz() validates the output from both paths before accepting it.
 *  - Anything that is not exactly five valid questions is an error.
 *  - Options are shuffled per-question after parsing (correctIndex updated).
 *
 * Rules:
 *  - Never simulates a response.
 *  - Never triggers a Gemini Nano download on page load.
 *  - Aborts in-flight work when the component unmounts.
 */
import { useState, useEffect, useCallback } from 'react';
import type { Note } from '../types';
import { generateContent } from '../lib/hybridAI';
import { isCloudAIAvailable } from '../lib/firebase';
import type { InferenceSource } from './useExplainNote';

export const QUIZ_QUESTION_COUNT = 5;
export const QUIZ_OPTION_COUNT = 4;

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
};

export type QuizStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'unavailable'
  | 'error';

export type QuizState = {
  status: QuizStatus;
  questions: QuizQuestion[] | null;
  errorMessage: string | null;
  /** Which inference path produced the result. */
  source: InferenceSource;
};

type QuizInput = Pick<Note, 'title' | 'content'>;

const CHECKING: QuizState = { status: 'checking', questions: null, errorMessage: null, source: null };
const GENERATING: QuizState = { status: 'generating', questions: null, errorMessage: null, source: null };

const SYSTEM_PROMPT =
  'Create exactly five distinct multiple-choice study questions based only on the ' +
  'supplied note. Each question must have exactly four distinct, plausible options ' +
  'and one correct answer. Use different concepts from the note; do not invent facts. ' +
  'Reply ONLY with JSON in this shape: ' +
  '{"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0}]}. ' +
  'correctIndex is zero-based (0 to 3). No markdown.';

/**
 * JSON Schema for the quiz response.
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
  return `${SYSTEM_PROMPT}\n\nTitle: ${title}\n\nNote:\n${content}\n\nCreate exactly five multiple-choice questions.`;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err;
  return 'Unknown error';
}

const normalized = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function parseQuiz(raw: string): QuizQuestion[] {
  let source = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    const start = source.indexOf('{');
    const end = source.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('The model did not return valid JSON.');
    try { parsed = JSON.parse(source.slice(start, end + 1)); }
    catch { throw new Error('The model did not return valid JSON.'); }
  }

  if (typeof parsed !== 'object' || parsed === null || !('questions' in parsed)) {
    throw new Error('The model did not return a questions list.');
  }
  const list = (parsed as { questions: unknown }).questions;
  if (!Array.isArray(list) || list.length !== QUIZ_QUESTION_COUNT) {
    throw new Error('The model must return exactly five questions.');
  }
  const seen = new Set<string>();
  return list.map((item: unknown, i: number): QuizQuestion => {
    if (typeof item !== 'object' || item === null) {
      throw new Error(`Question ${i + 1} has an invalid format.`);
    }
    const q = item as Record<string, unknown>;
    const question = typeof q.question === 'string' ? q.question.trim() : '';
    if (!question || seen.has(normalized(question))) {
      throw new Error(`Question ${i + 1} is empty or repeated.`);
    }
    seen.add(normalized(question));
    if (
      !Array.isArray(q.options) ||
      q.options.length !== QUIZ_OPTION_COUNT ||
      q.options.some((o: unknown) => typeof o !== 'string' || !o.trim())
    ) {
      throw new Error(`Question ${i + 1} needs four nonempty options.`);
    }
    const options = (q.options as string[]).map((o) => o.trim());
    if (new Set(options.map(normalized)).size !== QUIZ_OPTION_COUNT) {
      throw new Error(`Question ${i + 1} has duplicate options.`);
    }
    const correctIndex = q.correctIndex;
    if (
      typeof correctIndex !== 'number' ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex > 3
    ) {
      throw new Error(`Question ${i + 1} has an invalid answer index.`);
    }
    return { question, options, correctIndex };
  });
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
      QUIZ_GENERATION_CONFIG,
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
      questions: shuffleQuestions(parseQuiz(result.text)),
      errorMessage: null,
      source: src,
    };
  } catch (err) {
    signal.throwIfAborted();
    return { status: 'error', questions: null, errorMessage: toErrorMessage(err), source: null };
  }
}

export function useQuiz(note: QuizInput) {
  const { title, content } = note;
  const [state, setState] = useState<QuizState>(CHECKING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void generateQuiz({ title, content }, signal, () => {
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
