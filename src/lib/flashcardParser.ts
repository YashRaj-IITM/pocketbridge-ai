/**
 * flashcardParser — robust, schema-compliant JSON extraction and validation
 * for flashcard generation responses.
 *
 * Handles both strict cloud JSON (with responseJsonSchema) and unconstrained
 * on-device model output without mutating text inside JSON strings.
 */

export const FLASHCARD_COUNT = 5;

export type Flashcard = {
  question: string;
  answer: string;
};

/**
 * Fixed-field JSON schema used for Chrome Gemini Nano grammar-guided decoding.
 * Explicitly requires card1 through card5, preventing early array closing.
 */
export const FIXED_FIELD_CARD_ITEM = {
  type: 'object',
  properties: {
    question: { type: 'string' },
    answer: { type: 'string' },
  },
  required: ['question', 'answer'],
};

export const FIXED_FIELD_SCHEMA = {
  type: 'object',
  properties: {
    card1: FIXED_FIELD_CARD_ITEM,
    card2: FIXED_FIELD_CARD_ITEM,
    card3: FIXED_FIELD_CARD_ITEM,
    card4: FIXED_FIELD_CARD_ITEM,
    card5: FIXED_FIELD_CARD_ITEM,
  },
  required: ['card1', 'card2', 'card3', 'card4', 'card5'],
};

export type FlashcardParseErrorCode =
  | 'EMPTY_RESPONSE'
  | 'INVALID_JSON'
  | 'NOT_A_LIST'
  | 'INVALID_CARD_COUNT'
  | 'MISSING_FIELDS'
  | 'CORRUPTED_TEXT';

export class FlashcardParseError extends Error {
  readonly code: FlashcardParseErrorCode;

  constructor(code: FlashcardParseErrorCode, message: string) {
    super(message);
    this.name = 'FlashcardParseError';
    this.code = code;
  }
}

export const LEAKED_FLASHCARD_SCHEMA_REGEX =
  /(?:card[1-5]|question|answer)\s*"\s*:|"\s*(?:card[1-5]|question|answer)\s*":?|,\s*(?:card[1-5]|question|answer)\b|"\s*,\s*"|"\s*:\s*"|\{\s*"|"\s*\}|\[\s*\{|\}\s*\]/i;

export function hasFlashcardStructuralLeakage(text: string): boolean {
  if (typeof text !== 'string') return true;
  return LEAKED_FLASHCARD_SCHEMA_REGEX.test(text);
}

/**
 * Safely removes trailing commas before `}` or `]` without modifying any
 * characters inside JSON string literals.
 *
 * Uses a character scanner that tracks quote states and escape characters.
 */
export function stripTrailingCommas(jsonStr: string): string {
  let inString = false;
  let isEscaped = false;
  let lastCommaIndex = -1;
  const chars = Array.from(jsonStr);

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    if (inString) {
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
    } else {
      if (char === '"') {
        inString = true;
        lastCommaIndex = -1;
      } else if (char === ',') {
        lastCommaIndex = i;
      } else if (char === '}' || char === ']') {
        if (lastCommaIndex !== -1) {
          chars[lastCommaIndex] = ' ';
          lastCommaIndex = -1;
        }
      } else if (char !== ' ' && char !== '\t' && char !== '\n' && char !== '\r') {
        lastCommaIndex = -1;
      }
    }
  }
  return chars.join('');
}

/**
 * Safely escapes unescaped JSON control characters (code points 0x00-0x1F such as
 * literal newlines and tabs) ONLY inside string literals.
 *
 * Preserves already-escaped sequences (e.g. `\n`, `\t`, `\"`, `\\`) and all valid
 * formatting (newlines, tabs, spaces) outside strings. Does not invent missing structure.
 */
export function escapeControlCharactersInStrings(jsonStr: string): string {
  let inString = false;
  let isEscaped = false;
  let result = '';
  const chars = Array.from(jsonStr);

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    if (inString) {
      if (isEscaped) {
        isEscaped = false;
        result += char;
      } else if (char === '\\') {
        isEscaped = true;
        result += char;
      } else if (char === '"') {
        inString = false;
        result += char;
      } else if (char === '\n') {
        result += '\\n';
      } else if (char === '\r') {
        result += '\\r';
      } else if (char === '\t') {
        result += '\\t';
      } else if (char === '\b') {
        result += '\\b';
      } else if (char === '\f') {
        result += '\\f';
      } else {
        const code = char.charCodeAt(0);
        if (code < 32) {
          result += '\\u' + code.toString(16).padStart(4, '0');
        } else {
          result += char;
        }
      }
    } else {
      if (char === '"') {
        inString = true;
      }
      result += char;
    }
  }
  return result;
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
    throw new Error('The model returned an empty response.');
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

  throw new FlashcardParseError(
    'INVALID_JSON',
    'The model did not return valid JSON, so no flashcards could be read.',
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseArrayCards(list: unknown[]): Flashcard[] {
  if (list.length !== FLASHCARD_COUNT) {
    throw new FlashcardParseError(
      'INVALID_CARD_COUNT',
      `The model returned ${list.length} flashcard${list.length === 1 ? '' : 's'} instead of ${FLASHCARD_COUNT}.`,
    );
  }

  return list.map((item, i): Flashcard => {
    const question =
      isRecord(item) && typeof item.question === 'string' ? item.question.trim() : '';
    const answer =
      isRecord(item) && typeof item.answer === 'string' ? item.answer.trim() : '';

    if (question === '' || answer === '') {
      throw new FlashcardParseError(
        'MISSING_FIELDS',
        `Flashcard ${i + 1} is missing its question or answer.`,
      );
    }

    if (hasFlashcardStructuralLeakage(question) || hasFlashcardStructuralLeakage(answer)) {
      throw new FlashcardParseError(
        'CORRUPTED_TEXT',
        `Flashcard ${i + 1} contains leaked schema syntax or malformed JSON.`,
      );
    }

    return { question, answer };
  });
}

function parseFixedFieldRecord(record: Record<string, unknown>): Flashcard[] {
  const keys = ['card1', 'card2', 'card3', 'card4', 'card5'];
  const cards: Flashcard[] = [];

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const cardObj = record[key];
    if (!isRecord(cardObj)) {
      throw new FlashcardParseError(
        'MISSING_FIELDS',
        `Field "${key}" is missing or is not an object.`,
      );
    }
    const question = typeof cardObj.question === 'string' ? cardObj.question.trim() : '';
    const answer = typeof cardObj.answer === 'string' ? cardObj.answer.trim() : '';
    if (question === '' || answer === '') {
      throw new FlashcardParseError(
        'MISSING_FIELDS',
        `Card ${key} has an empty question or answer.`,
      );
    }
    if (hasFlashcardStructuralLeakage(question) || hasFlashcardStructuralLeakage(answer)) {
      throw new FlashcardParseError(
        'CORRUPTED_TEXT',
        `Card ${key} contains leaked schema syntax or malformed JSON.`,
      );
    }
    cards.push({ question, answer });
  }

  return cards;
}

/**
 * Validates any flashcards deck (from parsing, memory, or storage).
 * Ensures exactly 5 cards, nonempty questions/answers, and zero structural JSON leakage.
 */
export function validateFlashcards(
  cards: unknown,
  options?: { allowVariableCount?: boolean },
): {
  valid: boolean;
  reason?: string;
  cards?: Flashcard[];
} {
  if (!Array.isArray(cards)) {
    return { valid: false, reason: 'Cards must be an array.' };
  }
  if (!options?.allowVariableCount && cards.length !== FLASHCARD_COUNT) {
    return {
      valid: false,
      reason: `Deck must have exactly ${FLASHCARD_COUNT} cards, got ${cards.length}.`,
    };
  }
  if (options?.allowVariableCount && cards.length === 0) {
    return {
      valid: false,
      reason: 'Deck must have at least 1 card.',
    };
  }

  const validated: Flashcard[] = [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!isRecord(card)) {
      return { valid: false, reason: `Card ${i + 1} is not an object.` };
    }
    const question = typeof card.question === 'string' ? card.question.trim() : '';
    const answer = typeof card.answer === 'string' ? card.answer.trim() : '';
    if (!question || !answer) {
      return { valid: false, reason: `Card ${i + 1} has an empty question or answer.` };
    }
    if (hasFlashcardStructuralLeakage(question) || hasFlashcardStructuralLeakage(answer)) {
      return {
        valid: false,
        reason: `Card ${i + 1} contains leaked schema syntax or malformed JSON.`,
      };
    }
    validated.push({ question, answer });
  }

  return { valid: true, cards: validated };
}

/**
 * Validates parsed JSON structure and produces exactly five validated flashcards.
 * Supports both on-device fixed-field format ({ card1..card5 }) and cloud array format ({ flashcards: [...] } or [...]).
 * Rejects missing fields, wrong counts, and malformed inputs with FlashcardParseError.
 */
export function parseFlashcards(raw: string): Flashcard[] {
  if (raw.trim() === '') {
    throw new FlashcardParseError('EMPTY_RESPONSE', 'The model returned an empty response.');
  }

  const parsed = parseJsonLoosely(raw);

  // 1. Fixed-field on-device response shape
  if (isRecord(parsed) && 'card1' in parsed) {
    return parseFixedFieldRecord(parsed);
  }

  // 2. Cloud array response shape (either { flashcards: [...] } or bare [...])
  const list =
    Array.isArray(parsed)
      ? parsed
      : isRecord(parsed) && Array.isArray(parsed.flashcards)
        ? (parsed.flashcards as unknown[])
        : null;

  if (list !== null) {
    return parseArrayCards(list);
  }

  throw new FlashcardParseError(
    'NOT_A_LIST',
    'The model reply did not contain a valid list or structure of flashcards.',
  );
}

/**
 * Normalizes fixed-field JSON ({ card1: ..., card2: ..., card3: ..., card4: ..., card5: ... })
 * into strictly validated Flashcard[].
 * Rejects missing card keys, non-record fields, and empty questions/answers with FlashcardParseError.
 */
export function parseFixedFieldFlashcards(raw: string): Flashcard[] {
  if (raw.trim() === '') {
    throw new FlashcardParseError('EMPTY_RESPONSE', 'The model returned an empty response.');
  }

  const parsed = parseJsonLoosely(raw);
  if (!isRecord(parsed)) {
    throw new FlashcardParseError('NOT_A_LIST', 'Model reply was not a JSON object.');
  }

  return parseFixedFieldRecord(parsed);
}
