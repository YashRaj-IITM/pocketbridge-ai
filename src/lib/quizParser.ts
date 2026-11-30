/**
 * quizParser — robust, schema-compliant JSON extraction and validation
 * for multiple-choice quiz generation responses.
 *
 * Supports both on-device fixed-field format ({ q1..q5 }) and cloud array format
 * ({ questions: [...] } or bare [...]) without mutating text inside strings.
 */
import {
  stripTrailingCommas,
  escapeControlCharactersInStrings,
} from './flashcardParser.ts';

export const QUIZ_QUESTION_COUNT = 5;
export const QUIZ_OPTION_COUNT = 4;

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
};

/**
 * Fixed-field JSON schema used for Chrome Gemini Nano grammar-guided decoding.
 * Explicitly requires q1 through q5, each with a question, the correct answer,
 * and three distractors. Eliminates model-generated numeric answer pointers.
 */
export const FIXED_FIELD_QUIZ_QUESTION = {
  type: 'object',
  properties: {
    question: { type: 'string' },
    answer: { type: 'string' },
    distractor1: { type: 'string' },
    distractor2: { type: 'string' },
    distractor3: { type: 'string' },
  },
  required: ['question', 'answer', 'distractor1', 'distractor2', 'distractor3'],
};

export const FIXED_FIELD_QUIZ_SCHEMA = {
  type: 'object',
  properties: {
    q1: FIXED_FIELD_QUIZ_QUESTION,
    q2: FIXED_FIELD_QUIZ_QUESTION,
    q3: FIXED_FIELD_QUIZ_QUESTION,
    q4: FIXED_FIELD_QUIZ_QUESTION,
    q5: FIXED_FIELD_QUIZ_QUESTION,
  },
  required: ['q1', 'q2', 'q3', 'q4', 'q5'],
};

export const QUIZ_ON_DEVICE_OPTIONS = {
  responseConstraint: FIXED_FIELD_QUIZ_SCHEMA,
} as const;

export type QuizParseErrorCode =
  | 'EMPTY_RESPONSE'
  | 'INVALID_JSON'
  | 'NOT_AN_OBJECT'
  | 'INVALID_QUESTION_COUNT'
  | 'MISSING_FIELDS'
  | 'EMPTY_TEXT'
  | 'INVALID_INDEX'
  | 'DUPLICATE_OPTIONS'
  | 'DUPLICATE_QUESTIONS'
  | 'CORRUPTED_TEXT';

export class QuizParseError extends Error {
  readonly code: QuizParseErrorCode;

  constructor(code: QuizParseErrorCode, message: string) {
    super(message);
    this.name = 'QuizParseError';
    this.code = code;
  }
}

/**
 * Detects structural JSON leakage or leaked schema keys inside strings.
 *
 * Catches real-device Gemini Nano failure modes where model outputs schema
 * fragments inside answer choices or questions, e.g.:
 * - 'Four ATP molecules, distractor2":"One ATP molecule", distractor3":"Zero ATP molecules'
 * - 'Water and Pyruvate, distractor3":"Carbon Dioxide and Pyruvate'
 * - 'Electron acceptor, distractor3":"Glucose Oxidizer'
 * - 'Mitochondria, distractor2":"Cytoplasm", distractor3":"Endoplasmic Reticulum'
 */
export const LEAKED_SCHEMA_REGEX =
  /(?:distractor[1-3]|answer|question|options|correctIndex|q[1-5]|card[1-5])\s*"\s*:|"\s*(?:distractor[1-3]|answer|question|options|correctIndex|q[1-5]|card[1-5])\s*":?|,\s*(?:distractor[1-3]|answer|question)\b|"\s*,\s*"|"\s*:\s*"|\{\s*"|"\s*\}|\[\s*\{|\}\s*\]/i;

export function hasStructuralJsonLeakage(text: string): boolean {
  if (typeof text !== 'string') return true;
  return LEAKED_SCHEMA_REGEX.test(text);
}

const normalized = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function tryParseJson(str: string): unknown | null {
  const trimmed = str.trim();
  if (!trimmed) return null;

  // 1. Direct parse attempt
  try {
    return JSON.parse(trimmed);
  } catch {
    /* continue */
  }

  // 2. Parse with trailing commas stripped
  try {
    return JSON.parse(stripTrailingCommas(trimmed));
  } catch {
    /* continue */
  }

  // 3. Parse with unescaped control characters in strings escaped
  const escaped = escapeControlCharactersInStrings(trimmed);
  try {
    return JSON.parse(escaped);
  } catch {
    /* continue */
  }

  // 4. Parse with both control characters escaped and trailing commas stripped
  try {
    return JSON.parse(stripTrailingCommas(escaped));
  } catch {
    return null;
  }
}

/**
 * Extracts and parses a JSON object or array from raw text, accommodating
 * optional markdown fences or surrounding commentary without mutating text inside strings.
 */
export function parseJsonLoosely(raw: string): unknown {
  const text = raw.trim();
  if (!text) {
    throw new QuizParseError('EMPTY_RESPONSE', 'The model returned an empty response.');
  }

  // 1. Direct attempt
  const direct = tryParseJson(text);
  if (direct !== null) return direct;

  // 2. Fenced code block anywhere in text
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)\s*```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(text)) !== null) {
    const candidate = match[1]?.trim();
    if (candidate) {
      const parsed = tryParseJson(candidate);
      if (parsed !== null) return parsed;
    }
  }

  // 3. Balanced span extraction: find outermost object `{...}` or array `[...]`
  const spans: { start: number; end: number }[] = [];
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    spans.push({ start: firstBrace, end: lastBrace });
  }

  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    spans.push({ start: firstBracket, end: lastBracket });
  }

  // Try the span that starts earlier first
  spans.sort((a, b) => a.start - b.start);
  for (const { start, end } of spans) {
    const slice = text.slice(start, end + 1);
    const parsed = tryParseJson(slice);
    if (parsed !== null) return parsed;
  }

  throw new QuizParseError(
    'INVALID_JSON',
    'The model did not return valid JSON, so no quiz questions could be read.',
  );
}

/**
 * Parses and validates the fixed-field { q1..q5 } shape produced by Gemini Nano
 * under FIXED_FIELD_QUIZ_SCHEMA.
 * Expects { question, answer, distractor1, distractor2, distractor3 } per question.
 * Constructs options as [answer, distractor1, distractor2, distractor3] with correctIndex = 0.
 * Rejects missing fields, empty strings, and duplicate choices.
 */
export function parseFixedFieldQuiz(record: Record<string, unknown>): QuizQuestion[] {
  const keys = ['q1', 'q2', 'q3', 'q4', 'q5'];
  const questions: QuizQuestion[] = [];
  const seenQuestions = new Set<string>();

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const qObj = record[key];
    if (!isRecord(qObj)) {
      throw new QuizParseError('MISSING_FIELDS', `Question "${key}" is missing or is not an object.`);
    }

    // Question text
    if (typeof qObj.question !== 'string' || !qObj.question.trim()) {
      throw new QuizParseError('EMPTY_TEXT', `Question "${key}" has empty or missing question text.`);
    }
    const question = qObj.question.trim();
    if (hasStructuralJsonLeakage(question)) {
      throw new QuizParseError('CORRUPTED_TEXT', `Question "${key}" contains leaked schema fields or malformed JSON.`);
    }
    const normQ = normalized(question);
    if (seenQuestions.has(normQ)) {
      throw new QuizParseError('DUPLICATE_QUESTIONS', `Question "${key}" is repeated.`);
    }
    seenQuestions.add(normQ);

    // Answer and Distractors
    const rawOptions = [
      { name: 'answer', val: qObj.answer },
      { name: 'distractor1', val: qObj.distractor1 },
      { name: 'distractor2', val: qObj.distractor2 },
      { name: 'distractor3', val: qObj.distractor3 },
    ];
    const options: string[] = [];
    const seenOptions = new Set<string>();

    for (let optIdx = 0; optIdx < rawOptions.length; optIdx++) {
      const { name, val } = rawOptions[optIdx];
      if (typeof val !== 'string' || !val.trim()) {
        throw new QuizParseError(
          'EMPTY_TEXT',
          `Question "${key}" ${name} is empty or missing.`,
        );
      }
      const optText = val.trim();
      if (hasStructuralJsonLeakage(optText)) {
        throw new QuizParseError(
          'CORRUPTED_TEXT',
          `Question "${key}" ${name} contains leaked schema fields or malformed JSON: "${optText}".`,
        );
      }
      const normOpt = normalized(optText);
      if (seenOptions.has(normOpt)) {
        throw new QuizParseError(
          'DUPLICATE_OPTIONS',
          `Question "${key}" has duplicate option: "${optText}".`,
        );
      }
      seenOptions.add(normOpt);
      options.push(optText);
    }

    // Initial correctIndex is 0 (pointing to answer), which shuffleQuestions will later randomize
    const correctIndex = 0;
    questions.push({ question, options, correctIndex });
  }

  return questions;
}

/**
 * Parses and validates the array format ({ questions: [...] } or bare [...])
 * used by Cloud Gemini structured output.
 */
export function parseArrayQuiz(list: unknown[]): QuizQuestion[] {
  if (list.length !== QUIZ_QUESTION_COUNT) {
    throw new QuizParseError(
      'INVALID_QUESTION_COUNT',
      `The model returned ${list.length} question${list.length === 1 ? '' : 's'} instead of ${QUIZ_QUESTION_COUNT}.`,
    );
  }

  const seenQuestions = new Set<string>();
  return list.map((item, i): QuizQuestion => {
    if (!isRecord(item)) {
      throw new QuizParseError('MISSING_FIELDS', `Question ${i + 1} has an invalid format.`);
    }

    if (typeof item.question !== 'string' || !item.question.trim()) {
      throw new QuizParseError('EMPTY_TEXT', `Question ${i + 1} has empty or missing question text.`);
    }
    const question = item.question.trim();
    if (hasStructuralJsonLeakage(question)) {
      throw new QuizParseError('CORRUPTED_TEXT', `Question ${i + 1} contains leaked schema fields or malformed JSON.`);
    }
    const normQ = normalized(question);
    if (seenQuestions.has(normQ)) {
      throw new QuizParseError('DUPLICATE_QUESTIONS', `Question ${i + 1} is repeated.`);
    }
    seenQuestions.add(normQ);

    // Options can be in item.options (array) or item.option1..option4
    let rawOptions: unknown[];
    if (Array.isArray(item.options)) {
      rawOptions = item.options;
    } else if (
      'option1' in item ||
      'option2' in item ||
      'option3' in item ||
      'option4' in item
    ) {
      rawOptions = [item.option1, item.option2, item.option3, item.option4];
    } else {
      throw new QuizParseError('MISSING_FIELDS', `Question ${i + 1} needs four options.`);
    }

    if (rawOptions.length !== QUIZ_OPTION_COUNT) {
      throw new QuizParseError(
        'MISSING_FIELDS',
        `Question ${i + 1} must have exactly ${QUIZ_OPTION_COUNT} options, got ${rawOptions.length}.`,
      );
    }

    const options: string[] = [];
    const seenOptions = new Set<string>();
    for (let optIdx = 0; optIdx < QUIZ_OPTION_COUNT; optIdx++) {
      const optVal = rawOptions[optIdx];
      if (typeof optVal !== 'string' || !optVal.trim()) {
        throw new QuizParseError('EMPTY_TEXT', `Question ${i + 1} option ${optIdx + 1} is empty.`);
      }
      const optText = optVal.trim();
      if (hasStructuralJsonLeakage(optText)) {
        throw new QuizParseError(
          'CORRUPTED_TEXT',
          `Question ${i + 1} option ${optIdx + 1} contains leaked schema fields or malformed JSON: "${optText}".`,
        );
      }
      const normOpt = normalized(optText);
      if (seenOptions.has(normOpt)) {
        throw new QuizParseError('DUPLICATE_OPTIONS', `Question ${i + 1} has duplicate options.`);
      }
      seenOptions.add(normOpt);
      options.push(optText);
    }

    const correctIndex = item.correctIndex;
    if (
      typeof correctIndex !== 'number' ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex > 3
    ) {
      throw new QuizParseError('INVALID_INDEX', `Question ${i + 1} has an invalid answer index.`);
    }

    return { question, options, correctIndex };
  });
}

/**
 * Validates any quiz questions list (from parsing, memory, or storage).
 * Ensures exactly 5 questions, 4 options each, designated correctIndex 0..3,
 * and zero leaked schema keys or JSON fragments.
 */
export function validateQuizQuestions(questions: unknown): {
  valid: boolean;
  reason?: string;
  questions?: QuizQuestion[];
} {
  if (!Array.isArray(questions)) {
    return { valid: false, reason: 'Questions must be an array.' };
  }
  if (questions.length !== QUIZ_QUESTION_COUNT) {
    return {
      valid: false,
      reason: `Quiz must have exactly ${QUIZ_QUESTION_COUNT} questions, got ${questions.length}.`,
    };
  }

  const seenQuestions = new Set<string>();
  const validated: QuizQuestion[] = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!isRecord(q)) {
      return { valid: false, reason: `Question ${i + 1} is not an object.` };
    }

    if (typeof q.question !== 'string' || !q.question.trim()) {
      return { valid: false, reason: `Question ${i + 1} text is empty or missing.` };
    }
    const qText = q.question.trim();
    if (hasStructuralJsonLeakage(qText)) {
      return {
        valid: false,
        reason: `Question ${i + 1} contains leaked schema syntax or malformed JSON.`,
      };
    }
    const normQ = normalized(qText);
    if (seenQuestions.has(normQ)) {
      return { valid: false, reason: `Question ${i + 1} is a duplicate question.` };
    }
    seenQuestions.add(normQ);

    if (!Array.isArray(q.options) || q.options.length !== QUIZ_OPTION_COUNT) {
      return {
        valid: false,
        reason: `Question ${i + 1} must have exactly ${QUIZ_OPTION_COUNT} options.`,
      };
    }

    const seenOptions = new Set<string>();
    const options: string[] = [];
    for (let optIdx = 0; optIdx < QUIZ_OPTION_COUNT; optIdx++) {
      const opt = q.options[optIdx];
      if (typeof opt !== 'string' || !opt.trim()) {
        return {
          valid: false,
          reason: `Question ${i + 1} option ${optIdx + 1} is empty or missing.`,
        };
      }
      const optText = opt.trim();
      if (hasStructuralJsonLeakage(optText)) {
        return {
          valid: false,
          reason: `Question ${i + 1} option ${optIdx + 1} contains leaked schema syntax or malformed JSON: "${optText}".`,
        };
      }
      const normOpt = normalized(optText);
      if (seenOptions.has(normOpt)) {
        return {
          valid: false,
          reason: `Question ${i + 1} has duplicate option: "${optText}".`,
        };
      }
      seenOptions.add(normOpt);
      options.push(optText);
    }

    const correctIndex = q.correctIndex;
    if (
      typeof correctIndex !== 'number' ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= QUIZ_OPTION_COUNT
    ) {
      return {
        valid: false,
        reason: `Question ${i + 1} has an invalid correctIndex: ${String(correctIndex)}.`,
      };
    }

    validated.push({
      question: qText,
      options,
      correctIndex,
    });
  }

  return { valid: true, questions: validated };
}

/**
 * Validates parsed JSON structure and produces exactly five validated quiz questions.
 * Supports both on-device fixed-field format ({ q1..q5 }) and cloud array format
 * ({ questions: [...] } or bare [...]).
 * Rejects missing fields, wrong counts, and malformed inputs with QuizParseError.
 */
export function parseQuiz(raw: string): QuizQuestion[] {
  const parsed = parseJsonLoosely(raw);
  let questions: QuizQuestion[];

  if (isRecord(parsed)) {
    // 1. Check fixed-field q1..q5 shape
    if ('q1' in parsed || 'q2' in parsed || 'q3' in parsed || 'q4' in parsed || 'q5' in parsed) {
      questions = parseFixedFieldQuiz(parsed);
    } else if ('questions' in parsed) {
      // 2. Check { questions: [...] } wrapper
      const list = parsed.questions;
      if (Array.isArray(list)) {
        questions = parseArrayQuiz(list);
      } else {
        throw new QuizParseError('NOT_AN_OBJECT', 'The "questions" property is not an array.');
      }
    } else {
      throw new QuizParseError(
        'NOT_AN_OBJECT',
        'The model returned an unrecognized JSON structure for the quiz.',
      );
    }
  } else if (Array.isArray(parsed)) {
    // 3. Bare array [...]
    questions = parseArrayQuiz(parsed);
  } else {
    throw new QuizParseError('NOT_AN_OBJECT', 'The model did not return a JSON object or array.');
  }

  // Final fail-closed validation
  const validation = validateQuizQuestions(questions);
  if (!validation.valid) {
    throw new QuizParseError('CORRUPTED_TEXT', validation.reason ?? 'Quiz validation failed.');
  }

  return questions;
}
