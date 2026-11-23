/**
 * Unit tests for quizParser.
 * Runs directly with Node's native test runner (node --test) with zero external dependencies.
 */
import test from 'node:test';
import assert from 'node:assert';
import {
  parseQuiz,
  parseFixedFieldQuiz,
  parseArrayQuiz,
  QuizParseError,
  QUIZ_QUESTION_COUNT,
  QUIZ_OPTION_COUNT,
  FIXED_FIELD_QUIZ_QUESTION,
  FIXED_FIELD_QUIZ_SCHEMA,
  type QuizQuestion,
} from '../src/lib/quizParser.ts';

const SAMPLE_5_FIXED_FIELD = {
  q1: {
    question: 'What is photosynthesis?',
    option1: 'Conversion of light energy into chemical energy',
    option2: 'Cellular respiration in mitochondria',
    option3: 'Digestion of glucose in animals',
    option4: 'Absorption of nitrogen by roots',
    correctIndex: 0,
  },
  q2: {
    question: 'Where does photosynthesis primarily occur in plant cells?',
    option1: 'Nucleus',
    option2: 'Chloroplasts',
    option3: 'Ribosomes',
    option4: 'Endoplasmic reticulum',
    correctIndex: 1,
  },
  q3: {
    question: 'Which green pigment absorbs light for photosynthesis?',
    option1: 'Hemoglobin',
    option2: 'Carotenoid',
    option3: 'Chlorophyll',
    option4: 'Anthocyanin',
    correctIndex: 2,
  },
  q4: {
    question: 'What are the main products of photosynthesis?',
    option1: 'Glucose and oxygen',
    option2: 'Carbon dioxide and water',
    option3: 'Nitrogen and methane',
    option4: 'ATP and lactic acid',
    correctIndex: 0,
  },
  q5: {
    question: 'Which of the following are primary reactants for photosynthesis?',
    option1: 'Oxygen and nitrogen',
    option2: 'Methane and ozone',
    option3: 'Glucose and carbon monoxide',
    option4: 'Carbon dioxide, water, and sunlight',
    correctIndex: 3,
  },
};

const SAMPLE_5_CLOUD_ARRAY = [
  {
    question: 'What is photosynthesis?',
    options: [
      'Conversion of light energy into chemical energy',
      'Cellular respiration in mitochondria',
      'Digestion of glucose in animals',
      'Absorption of nitrogen by roots',
    ],
    correctIndex: 0,
  },
  {
    question: 'Where does photosynthesis primarily occur in plant cells?',
    options: ['Nucleus', 'Chloroplasts', 'Ribosomes', 'Endoplasmic reticulum'],
    correctIndex: 1,
  },
  {
    question: 'Which green pigment absorbs light for photosynthesis?',
    options: ['Hemoglobin', 'Carotenoid', 'Chlorophyll', 'Anthocyanin'],
    correctIndex: 2,
  },
  {
    question: 'What are the main products of photosynthesis?',
    options: [
      'Glucose and oxygen',
      'Carbon dioxide and water',
      'Nitrogen and methane',
      'ATP and lactic acid',
    ],
    correctIndex: 0,
  },
  {
    question: 'Which of the following are primary reactants for photosynthesis?',
    options: [
      'Oxygen and nitrogen',
      'Methane and ozone',
      'Glucose and carbon monoxide',
      'Carbon dioxide, water, and sunlight',
    ],
    correctIndex: 3,
  },
];

test('parseFixedFieldQuiz parses valid fixed-field object', () => {
  const result = parseFixedFieldQuiz(SAMPLE_5_FIXED_FIELD);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[0].question, 'What is photosynthesis?');
  assert.strictEqual(result[0].options.length, QUIZ_OPTION_COUNT);
  assert.strictEqual(result[0].options[0], 'Conversion of light energy into chemical energy');
  assert.strictEqual(result[0].correctIndex, 0);

  // Check question 3 answer mapping: correctIndex 2 -> option3 'Chlorophyll'
  assert.strictEqual(result[2].correctIndex, 2);
  assert.strictEqual(result[2].options[result[2].correctIndex], 'Chlorophyll');

  // Check question 5 answer mapping: correctIndex 3 -> option4
  assert.strictEqual(result[4].correctIndex, 3);
  assert.strictEqual(result[4].options[result[4].correctIndex], 'Carbon dioxide, water, and sunlight');
});

test('parseArrayQuiz parses valid cloud array wrapped in object', () => {
  const direct = parseArrayQuiz(SAMPLE_5_CLOUD_ARRAY);
  assert.strictEqual(direct.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(direct[0].question, 'What is photosynthesis?');

  const raw = JSON.stringify({ questions: SAMPLE_5_CLOUD_ARRAY });
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[0].question, 'What is photosynthesis?');
  assert.strictEqual(result[1].correctIndex, 1);
  assert.strictEqual(result[1].options[result[1].correctIndex], 'Chloroplasts');
});

test('parseQuiz parses bare array format', () => {
  const raw = JSON.stringify(SAMPLE_5_CLOUD_ARRAY);
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[2].options[2], 'Chlorophyll');
});

test('parseQuiz handles markdown code fences', () => {
  const raw = `\`\`\`json\n${JSON.stringify(SAMPLE_5_FIXED_FIELD, null, 2)}\n\`\`\``;
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[0].question, 'What is photosynthesis?');
});

test('parseQuiz handles prose before and after JSON', () => {
  const raw = `Here are the quiz questions you requested:\n\n${JSON.stringify(
    SAMPLE_5_FIXED_FIELD,
  )}\n\nGood luck studying!`;
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[4].correctIndex, 3);
});

test('parseQuiz handles trailing commas outside strings', () => {
  // Add trailing comma after option4 and after q5
  const raw = JSON.stringify(SAMPLE_5_FIXED_FIELD)
    .replace('"correctIndex":0}', '"correctIndex":0,}')
    .replace(/}}$/, '},}');
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
});

test('parseQuiz preserves commas and quotes inside options and questions', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q1.question = 'What, in biology, is "photosynthesis"?';
  custom.q1.option1 = 'Process (A), method (B), and reaction (C)';
  const raw = JSON.stringify(custom);
  const result = parseQuiz(raw);
  assert.strictEqual(result[0].question, 'What, in biology, is "photosynthesis"?');
  assert.strictEqual(result[0].options[0], 'Process (A), method (B), and reaction (C)');
});

test('parseQuiz handles unescaped control characters (newlines/tabs) in strings', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  // Add literal newline into question and literal tab into option
  let raw = JSON.stringify(custom);
  raw = raw.replace('What is photosynthesis?', 'What is\nphotosynthesis?');
  raw = raw.replace('Chloroplasts', 'Chloro\tplasts');
  const result = parseQuiz(raw);
  assert.strictEqual(result[0].question, 'What is\nphotosynthesis?');
  assert.strictEqual(result[1].options[1], 'Chloro\tplasts');
});

test('rejects missing question field in fixed-field format', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  delete (custom as Record<string, unknown>).q4;
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'MISSING_FIELDS',
  );
});

test('rejects missing options in a question', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  delete (custom.q2 as Record<string, unknown>).option4;
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_TEXT',
  );
});

test('rejects empty question text', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q1.question = '   ';
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_TEXT',
  );
});

test('rejects empty option text', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q3.option2 = '';
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_TEXT',
  );
});

test('rejects duplicate options within the same question', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q1.option1 = 'Same Answer';
  custom.q1.option2 = 'same answer'; // duplicate under normalization
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'DUPLICATE_OPTIONS',
  );
});

test('rejects duplicate questions across the quiz', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q2.question = custom.q1.question;
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'DUPLICATE_QUESTIONS',
  );
});

test('rejects invalid correctIndex (out of range, float, string)', () => {
  // Test > 3
  const high = structuredClone(SAMPLE_5_FIXED_FIELD);
  high.q1.correctIndex = 4;
  assert.throws(
    () => parseQuiz(JSON.stringify(high)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_INDEX',
  );

  // Test < 0
  const low = structuredClone(SAMPLE_5_FIXED_FIELD);
  low.q1.correctIndex = -1;
  assert.throws(
    () => parseQuiz(JSON.stringify(low)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_INDEX',
  );

  // Test float
  const floatIdx = structuredClone(SAMPLE_5_FIXED_FIELD);
  floatIdx.q1.correctIndex = 1.5 as number;
  assert.throws(
    () => parseQuiz(JSON.stringify(floatIdx)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_INDEX',
  );

  // Test string representation (not allowed, strictly integer)
  const strIdx = structuredClone(SAMPLE_5_FIXED_FIELD);
  (strIdx.q1 as unknown as { correctIndex: unknown }).correctIndex = '0';
  assert.throws(
    () => parseQuiz(JSON.stringify(strIdx)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_INDEX',
  );
});

test('FIXED_FIELD_QUIZ_SCHEMA specifies integer enum [0, 1, 2, 3] for correctIndex', () => {
  const qItem = FIXED_FIELD_QUIZ_QUESTION;
  assert.strictEqual(qItem.properties.correctIndex.type, 'integer');
  assert.deepStrictEqual(qItem.properties.correctIndex.enum, [0, 1, 2, 3]);

  // Root schema requires all five questions
  assert.deepStrictEqual(FIXED_FIELD_QUIZ_SCHEMA.required, ['q1', 'q2', 'q3', 'q4', 'q5']);
});

test('parses questions with all valid zero-based indices (0, 1, 2, 3)', () => {
  const sample = structuredClone(SAMPLE_5_FIXED_FIELD);
  sample.q1.correctIndex = 0;
  sample.q2.correctIndex = 1;
  sample.q3.correctIndex = 2;
  sample.q4.correctIndex = 3;
  sample.q5.correctIndex = 0;
  const result = parseQuiz(JSON.stringify(sample));
  assert.strictEqual(result[0].correctIndex, 0);
  assert.strictEqual(result[1].correctIndex, 1);
  assert.strictEqual(result[2].correctIndex, 2);
  assert.strictEqual(result[3].correctIndex, 3);
  assert.strictEqual(result[4].correctIndex, 0);
});

test('rejects incorrect question count in array format', () => {
  // 4 questions
  const four = SAMPLE_5_CLOUD_ARRAY.slice(0, 4);
  assert.throws(
    () => parseQuiz(JSON.stringify({ questions: four })),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_QUESTION_COUNT',
  );

  // 6 questions
  const six = [...SAMPLE_5_CLOUD_ARRAY, SAMPLE_5_CLOUD_ARRAY[0]];
  assert.throws(
    () => parseQuiz(JSON.stringify({ questions: six })),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_QUESTION_COUNT',
  );
});

test('rejects empty and malformed JSON', () => {
  assert.throws(
    () => parseQuiz(''),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_RESPONSE',
  );
  assert.throws(
    () => parseQuiz('{"q1": { incomplete json'),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_JSON',
  );
  assert.throws(
    () => parseQuiz('42'),
    (err: unknown) => err instanceof QuizParseError && err.code === 'NOT_AN_OBJECT',
  );
});

test('shuffle preserves the correct option value at the new correctIndex', () => {
  const questions = parseFixedFieldQuiz(SAMPLE_5_FIXED_FIELD);
  for (const q of questions) {
    const originalCorrectOption = q.options[q.correctIndex];

    // Simulate shuffle logic
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const shuffled: QuizQuestion = {
      question: q.question,
      options: order.map((i) => q.options[i]!),
      correctIndex: order.indexOf(q.correctIndex),
    };

    assert.strictEqual(
      shuffled.options[shuffled.correctIndex],
      originalCorrectOption,
      'The shuffled correctIndex must point to the same correct option text',
    );
  }
});
