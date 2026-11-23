/**
 * Developer-only isolated on-device structured output experiments.
 * Tests whether Chrome Gemini Nano with responseConstraint can reliably
 * generate valid JSON flashcards without cloud fallback.
 *
 * Privacy guarantee: Never logs note content, user prompts, raw model responses,
 * API keys, or credentials.
 */
import { getGenerativeModel, InferenceMode } from 'firebase/ai';
import { firebaseAI } from '../lib/firebase';
import {
  FLASHCARD_COUNT,
  parseFlashcards,
  parseFixedFieldFlashcards,
  FlashcardParseError,
  FIXED_FIELD_SCHEMA,
} from '../lib/flashcardParser';
import {
  QUIZ_QUESTION_COUNT,
  parseQuiz,
  QuizParseError,
  FIXED_FIELD_QUIZ_SCHEMA,
} from '../lib/quizParser';

declare global {
  interface Window {
    __pbRunOnDeviceExperiment?: (iterations?: number) => Promise<ExperimentSummary>;
    __pbRunFixedFieldExperiment?: (iterations?: number) => Promise<ExperimentSummary>;
    __pbRunQuizExperiment?: (iterations?: number) => Promise<ExperimentSummary>;
    __pbTestEnumSchema?: () => Promise<{ supported: boolean; error?: string }>;
  }
}

/**
 * Minimal structural schema for Prompt API grammar-guided decoding (Array approach).
 * Uses core JSON Schema keywords only to avoid unsupported keyword exceptions.
 */
const MINIMAL_FLASHCARD_SCHEMA = {
  type: 'object',
  properties: {
    flashcards: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          answer: { type: 'string' },
        },
        required: ['question', 'answer'],
      },
    },
  },
  required: ['flashcards'],
};

/**
 * Fixed nonsensitive public domain sample note.
 */
const SAMPLE_NOTE = {
  title: 'Photosynthesis Basics',
  content:
    'Photosynthesis is the process used by plants, algae, and certain bacteria to convert light energy into chemical energy. In plant cells, this takes place inside chloroplasts using chlorophyll. Water and carbon dioxide are transformed into glucose and oxygen.',
};

const ARRAY_EXPERIMENT_PROMPT = [
  "You create study flashcards from a student's note inside a note-taking app.",
  `Write exactly ${FLASHCARD_COUNT} flashcards.`,
  'Each flashcard must have a short, specific question and one short sentence per answer.',
  'Cover different ideas from the note and never repeat a question.',
  'Base every card on the note, using widely known background only to clarify.',
  'Do not invent facts the note does not support.',
  'Reply strictly in the flashcards JSON shape with nothing else.',
  `\n\nTitle: ${SAMPLE_NOTE.title}\n\nNote:\n${SAMPLE_NOTE.content}`,
].join(' ');

const FIXED_FIELD_PROMPT = [
  "You create study flashcards from a student's note inside a note-taking app.",
  'Write exactly 5 flashcards labeled card1, card2, card3, card4, and card5.',
  'Each flashcard must have a short, specific question and one short sentence per answer.',
  'Cover different ideas from the note and never repeat a question.',
  'Base every card on the note, using widely known background only to clarify.',
  'Do not invent facts the note does not support.',
  'Reply strictly in JSON shape with keys card1 through card5, with nothing before or after it.',
  `\n\nTitle: ${SAMPLE_NOTE.title}\n\nNote:\n${SAMPLE_NOTE.content}`,
].join(' ');

export type SingleRunResult = {
  run: number;
  pass: boolean;
  inferenceSource: string;
  responseLength: number;
  cardCount: number | null;
  errorCategory: string | null;
  errorMessage?: string | null;
  directJsonParse?: boolean;
  keysPresent?: string;
  failureDetail?: string | null;
  durationMs: number;
};

export type ExperimentSummary = {
  totalRuns: number;
  passedRuns: number;
  failedRuns: number;
  passRate: string;
  results: SingleRunResult[];
};

let isExperimentRunning = false;

/**
 * Experiment 1: Array-based minimal responseConstraint (baseline from previous 7/10 run).
 */
export async function runOnDeviceExperiment(iterations = 1): Promise<ExperimentSummary> {
  if (!firebaseAI) {
    throw new Error('Firebase AI is not initialized. Ensure .env.local has valid Firebase config.');
  }

  const count = Math.max(1, Math.min(Math.floor(Number(iterations) || 1), 50));

  if (isExperimentRunning) {
    const msg = '[Array Experiment] Another experiment run is already in progress. Please wait for it to finish.';
    console.warn(msg);
    throw new Error(msg);
  }

  isExperimentRunning = true;
  console.log(`[Array Experiment] Starting batch of ${count} sequential run(s) on Gemini Nano (ONLY_ON_DEVICE)...`);

  const results: SingleRunResult[] = [];

  try {
    for (let i = 1; i <= count; i++) {
      console.log(`[Array Experiment] Starting run ${i}/${count}... (awaiting Gemini Nano on-device generation)`);
      const startTime = performance.now();
      let pass = false;
      let inferenceSource = 'unknown';
      let responseLength = 0;
      let cardCount: number | null = null;
      let errorCategory: string | null = null;

      try {
        const model = getGenerativeModel(firebaseAI, {
          mode: InferenceMode.ONLY_ON_DEVICE,
          onDeviceParams: {
            promptOptions: {
              responseConstraint: MINIMAL_FLASHCARD_SCHEMA,
            },
          },
        });

        const res = await model.generateContent(ARRAY_EXPERIMENT_PROMPT);
        inferenceSource = res.response.inferenceSource ?? 'unknown';
        const text = res.response.text().trim();
        responseLength = text.length;

        const cards = parseFlashcards(text);
        cardCount = cards.length;
        pass = cardCount === FLASHCARD_COUNT;
      } catch (err) {
        if (err instanceof FlashcardParseError) {
          errorCategory = `parse:${err.code.toLowerCase()}`;
        } else if (err instanceof Error) {
          errorCategory = `sdk:${err.name || 'error'}`;
        } else {
          errorCategory = 'unknown_error';
        }
      }

      const durationMs = Math.round(performance.now() - startTime);

      console.log(
        `[Array Experiment] Run ${i}/${count} finished in ${durationMs}ms — ${
          pass ? 'PASS (5 cards)' : `FAIL (${errorCategory ?? 'unknown'})`
        }`,
      );

      results.push({
        run: i,
        pass,
        inferenceSource,
        responseLength,
        cardCount,
        errorCategory,
        durationMs,
      });
    }
  } finally {
    isExperimentRunning = false;
  }

  const passedRuns = results.filter((r) => r.pass).length;
  const summary: ExperimentSummary = {
    totalRuns: count,
    passedRuns,
    failedRuns: count - passedRuns,
    passRate: `${Math.round((passedRuns / count) * 100)}%`,
    results,
  };

  console.log(
    `[Array Experiment] =========================================\n` +
      `[Array Experiment] SUMMARY: ${passedRuns}/${count} passed (${summary.passRate})\n` +
      `[Array Experiment] =========================================`,
  );
  console.table(results);
  return summary;
}

/**
 * Experiment 2: Fixed-field responseConstraint (card1..card5 required properties).
 * Prevents premature closing of array items by forcing 5 explicit top-level keys.
 */
export async function runFixedFieldExperiment(iterations = 1): Promise<ExperimentSummary> {
  if (!firebaseAI) {
    throw new Error('Firebase AI is not initialized. Ensure .env.local has valid Firebase config.');
  }

  const count = Math.max(1, Math.min(Math.floor(Number(iterations) || 1), 50));

  if (isExperimentRunning) {
    const msg = '[Fixed-Field Experiment] Another experiment run is already in progress. Please wait for it to finish.';
    console.warn(msg);
    throw new Error(msg);
  }

  isExperimentRunning = true;
  console.log(`[Fixed-Field Experiment] Starting batch of ${count} sequential run(s) on Gemini Nano (ONLY_ON_DEVICE)...`);

  const results: SingleRunResult[] = [];

  try {
    for (let i = 1; i <= count; i++) {
      console.log(`[Fixed-Field Experiment] Starting run ${i}/${count}... (awaiting Gemini Nano on-device generation)`);
      const startTime = performance.now();
      let pass = false;
      let inferenceSource = 'unknown';
      let responseLength = 0;
      let cardCount: number | null = null;
      let errorCategory: string | null = null;

      try {
        const model = getGenerativeModel(firebaseAI, {
          mode: InferenceMode.ONLY_ON_DEVICE,
          onDeviceParams: {
            promptOptions: {
              responseConstraint: FIXED_FIELD_SCHEMA,
            },
          },
        });

        const res = await model.generateContent(FIXED_FIELD_PROMPT);
        inferenceSource = res.response.inferenceSource ?? 'unknown';
        const text = res.response.text().trim();
        responseLength = text.length;

        const cards = parseFixedFieldFlashcards(text);
        cardCount = cards.length;
        pass = cardCount === FLASHCARD_COUNT;
      } catch (err) {
        if (err instanceof FlashcardParseError) {
          errorCategory = `parse:${err.code.toLowerCase()}`;
        } else if (err instanceof Error) {
          errorCategory = `sdk:${err.name || 'error'}`;
        } else {
          errorCategory = 'unknown_error';
        }
      }

      const durationMs = Math.round(performance.now() - startTime);

      console.log(
        `[Fixed-Field Experiment] Run ${i}/${count} finished in ${durationMs}ms — ${
          pass ? 'PASS (5 cards)' : `FAIL (${errorCategory ?? 'unknown'})`
        }`,
      );

      results.push({
        run: i,
        pass,
        inferenceSource,
        responseLength,
        cardCount,
        errorCategory,
        durationMs,
      });
    }
  } finally {
    isExperimentRunning = false;
  }

  const passedRuns = results.filter((r) => r.pass).length;
  const summary: ExperimentSummary = {
    totalRuns: count,
    passedRuns,
    failedRuns: count - passedRuns,
    passRate: `${Math.round((passedRuns / count) * 100)}%`,
    results,
  };

  console.log(
    `[Fixed-Field Experiment] =========================================\n` +
      `[Fixed-Field Experiment] SUMMARY: ${passedRuns}/${count} passed (${summary.passRate})\n` +
      `[Fixed-Field Experiment] =========================================`,
  );
  console.table(results);
  return summary;
}

const QUIZ_FIXED_FIELD_PROMPT = [
  'Create exactly 5 distinct multiple-choice study questions based on the note.',
  'Cover different concepts from the note and do not invent facts.',
  'Write questions and choices concisely.',
  'For each question provide: the question, the single factually correct answer, and 3 plausible but incorrect distractors (distractor1, distractor2, distractor3).',
  'Ensure the distractors are distinct and non-overlapping. Never output duplicate options.',
  'Never generate numeric answer indices or pointers.',
  'Reply strictly in JSON with keys q1 through q5, with nothing before or after it:',
  '{"q1":{"question":"...","answer":"...","distractor1":"...","distractor2":"...","distractor3":"..."},"q2":{...},"q3":{...},"q4":{...},"q5":{...}}',
  `\n\nTitle: ${SAMPLE_NOTE.title}\n\nNote:\n${SAMPLE_NOTE.content}`,
].join(' ');

/**
 * Developer helper to quickly verify if Chrome's on-device Prompt API
 * supports integer enum constraints ({ type: 'integer', enum: [0, 1, 2, 3] }).
 */
export async function testEnumSchemaSupport(): Promise<{ supported: boolean; error?: string }> {
  if (!firebaseAI) throw new Error('Firebase AI not configured');
  try {
    const testSchema = {
      type: 'object',
      properties: {
        choice: { type: 'integer', enum: [0, 1, 2, 3] },
      },
      required: ['choice'],
    };
    const model = getGenerativeModel(firebaseAI, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        promptOptions: { responseConstraint: testSchema },
      },
    });
    await model.generateContent('Output JSON with choice set to 2: {"choice": 2}');
    return { supported: true };
  } catch (err) {
    return { supported: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function probeQuizDiagnostics(text: string, err: unknown): {
  directJsonParse: boolean;
  keysPresent: string;
  failureDetail: string | null;
  errorMessage: string | null;
} {
  const errorMessage = err instanceof Error ? err.message : err ? String(err) : null;
  let directJsonParse = false;
  let parsed: unknown = null;

  try {
    parsed = JSON.parse(text);
    directJsonParse = true;
  } catch {
    directJsonParse = false;
  }

  if (!parsed) {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(text.slice(firstBrace, lastBrace + 1));
      } catch {
        /* continue */
      }
    }
  }

  let keysPresent = 'none';
  let failureDetail: string | null = null;

  if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    const keys = Object.keys(obj);
    keysPresent = keys.length > 0 ? keys.join(',') : 'empty_object';

    const requiredKeys = ['q1', 'q2', 'q3', 'q4', 'q5'];
    const missing = requiredKeys.filter((k) => !(k in obj));
    if (missing.length > 0) {
      failureDetail = `Missing keys: ${missing.join(', ')}`;
    } else {
      for (const k of requiredKeys) {
        const item = obj[k];
        if (typeof item !== 'object' || item === null) {
          failureDetail = `${k} is not an object`;
          break;
        }
        const q = item as Record<string, unknown>;
        if (typeof q.question !== 'string' || !q.question.trim()) {
          failureDetail = `${k}: question text missing/empty`;
          break;
        }
        const opts = [
          { name: 'answer', val: q.answer },
          { name: 'distractor1', val: q.distractor1 },
          { name: 'distractor2', val: q.distractor2 },
          { name: 'distractor3', val: q.distractor3 },
        ];
        const emptyOpt = opts.find((o) => typeof o.val !== 'string' || !o.val.trim());
        if (emptyOpt) {
          failureDetail = `${k}: ${emptyOpt.name} missing/empty`;
          break;
        }
        const normOpts = opts.map((o) => String(o.val).toLowerCase().trim());
        const dupOpt = normOpts.find((o, idx) => normOpts.indexOf(o) !== idx);
        if (dupOpt) {
          failureDetail = `${k}: duplicate option "${dupOpt}"`;
          break;
        }
      }
    }
  } else if (!directJsonParse) {
    failureDetail = text.length < 600 ? `Truncated JSON (${text.length} chars)` : 'Invalid JSON syntax';
  }

  return { directJsonParse, keysPresent, failureDetail, errorMessage };
}

/**
 * Experiment 3: Quiz fixed-field (q1..q5) responseConstraint on Gemini Nano.
 */
export async function runQuizExperiment(iterations = 1): Promise<ExperimentSummary> {
  if (!firebaseAI) {
    throw new Error('Firebase AI is not initialized. Ensure .env.local has valid Firebase config.');
  }

  const count = Math.max(1, Math.min(Math.floor(Number(iterations) || 1), 50));

  if (isExperimentRunning) {
    const msg = '[Quiz Experiment] Another experiment run is already in progress. Please wait for it to finish.';
    console.warn(msg);
    throw new Error(msg);
  }

  isExperimentRunning = true;
  console.log(`[Quiz Experiment] Starting batch of ${count} sequential run(s) on Gemini Nano (ONLY_ON_DEVICE)...`);

  const results: SingleRunResult[] = [];

  try {
    for (let i = 1; i <= count; i++) {
      console.log(`[Quiz Experiment] Starting run ${i}/${count}... (awaiting Gemini Nano on-device generation)`);
      const startTime = performance.now();
      let pass = false;
      let inferenceSource = 'unknown';
      let responseLength = 0;
      let questionCount: number | null = null;
      let errorCategory: string | null = null;
      let probe: ReturnType<typeof probeQuizDiagnostics> | null = null;

      let rawResponse = '';

      try {
        const model = getGenerativeModel(firebaseAI, {
          mode: InferenceMode.ONLY_ON_DEVICE,
          onDeviceParams: {
            promptOptions: {
              responseConstraint: FIXED_FIELD_QUIZ_SCHEMA,
            },
          },
        });

        const res = await model.generateContent(QUIZ_FIXED_FIELD_PROMPT);
        inferenceSource = res.response.inferenceSource ?? 'unknown';
        rawResponse = res.response.text().trim();
        responseLength = rawResponse.length;

        const questions = parseQuiz(rawResponse);
        questionCount = questions.length;
        pass = questionCount === QUIZ_QUESTION_COUNT;
      } catch (err) {
        probe = probeQuizDiagnostics(rawResponse, err);
        if (err instanceof QuizParseError) {
          errorCategory = `parse:${err.code.toLowerCase()}`;
        } else if (err instanceof Error) {
          errorCategory = `sdk:${err.name || 'error'}`;
        } else {
          errorCategory = 'unknown_error';
        }
      }

      const durationMs = Math.round(performance.now() - startTime);

      console.log(
        `[Quiz Experiment] Run ${i}/${count} finished in ${durationMs}ms — ${
          pass ? 'PASS (5 questions)' : `FAIL (${errorCategory ?? 'unknown'}: ${probe?.failureDetail ?? probe?.errorMessage ?? 'error'})`
        }`,
      );

      if (!pass && probe) {
        console.warn(
          `[Quiz Experiment] Run ${i}/${count} DIAGNOSTIC: ` +
            `category=${errorCategory} | detail=${probe.failureDetail ?? probe.errorMessage} | ` +
            `length=${responseLength} chars | directJsonParse=${probe.directJsonParse} | keys=${probe.keysPresent}`,
        );
      }

      results.push({
        run: i,
        pass,
        inferenceSource,
        responseLength,
        cardCount: questionCount,
        errorCategory,
        errorMessage: probe?.errorMessage ?? null,
        directJsonParse: probe?.directJsonParse,
        keysPresent: probe?.keysPresent,
        failureDetail: probe?.failureDetail ?? null,
        durationMs,
      });
    }
  } finally {
    isExperimentRunning = false;
  }

  const passedRuns = results.filter((r) => r.pass).length;
  const summary: ExperimentSummary = {
    totalRuns: count,
    passedRuns,
    failedRuns: count - passedRuns,
    passRate: `${Math.round((passedRuns / count) * 100)}%`,
    results,
  };

  console.log(
    `[Quiz Experiment] =========================================\n` +
      `[Quiz Experiment] SUMMARY: ${passedRuns}/${count} passed (${summary.passRate})\n` +
      `[Quiz Experiment] =========================================`,
  );
  console.table(results);
  return summary;
}
