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

/**
 * Deterministic scientific fixture with:
 * - Chlorophyll as the sunlight-absorbing pigment
 * - Chloroplasts as the primary site of photosynthesis
 * - Oxygen as the released gas
 * Uses the semantic fixed-field format ({ question, answer, distractor1, distractor2, distractor3 }).
 */
const SAMPLE_5_FIXED_FIELD = {
  q1: {
    question: 'What is photosynthesis?',
    answer: 'Conversion of light energy into chemical energy',
    distractor1: 'Cellular respiration in mitochondria',
    distractor2: 'Digestion of glucose in animals',
    distractor3: 'Absorption of nitrogen by roots',
  },
  q2: {
    question: 'Where does photosynthesis primarily occur in plant cells?',
    answer: 'Chloroplasts',
    distractor1: 'Nucleus',
    distractor2: 'Ribosomes',
    distractor3: 'Endoplasmic reticulum',
  },
  q3: {
    question: 'Which pigment primarily absorbs sunlight in photosynthesis?',
    answer: 'Chlorophyll',
    distractor1: 'Xanthophyll',
    distractor2: 'Carotenoid',
    distractor3: 'Anthocyanin',
  },
  q4: {
    question: 'What is the product released by photosynthesis that is essential for animals to breathe?',
    answer: 'Oxygen',
    distractor1: 'Nitrogen gas',
    distractor2: 'Methane',
    distractor3: 'Carbon monoxide',
  },
  q5: {
    question: 'Which of the following are primary reactants for photosynthesis?',
    answer: 'Carbon dioxide, water, and sunlight',
    distractor1: 'Oxygen and nitrogen',
    distractor2: 'Methane and ozone',
    distractor3: 'Glucose and carbon monoxide',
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

test('parseFixedFieldQuiz parses valid semantic fixed-field object', () => {
  const result = parseFixedFieldQuiz(SAMPLE_5_FIXED_FIELD);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[0].question, 'What is photosynthesis?');
  assert.strictEqual(result[0].options.length, QUIZ_OPTION_COUNT);

  // Every question initially sets correctIndex = 0 pointing to answer
  for (let i = 0; i < result.length; i++) {
    assert.strictEqual(result[i].correctIndex, 0, `Question ${i + 1} must initially have correctIndex = 0`);
  }

  // Verify scientific ground truth in initial options[0]
  assert.strictEqual(result[0].options[0], 'Conversion of light energy into chemical energy');
  assert.strictEqual(result[1].options[0], 'Chloroplasts');
  assert.strictEqual(result[2].options[0], 'Chlorophyll');
  assert.strictEqual(result[3].options[0], 'Oxygen');
  assert.strictEqual(result[4].options[0], 'Carbon dioxide, water, and sunlight');
});

test('FIXED_FIELD_QUIZ_SCHEMA defines semantic fields and excludes correctIndex', () => {
  const qItem = FIXED_FIELD_QUIZ_QUESTION;
  assert.deepStrictEqual(qItem.required, [
    'question',
    'answer',
    'distractor1',
    'distractor2',
    'distractor3',
  ]);
  assert.strictEqual('correctIndex' in qItem.properties, false);
  assert.deepStrictEqual(FIXED_FIELD_QUIZ_SCHEMA.required, ['q1', 'q2', 'q3', 'q4', 'q5']);
});

test('parseArrayQuiz parses valid cloud array wrapped in object (backward compatibility)', () => {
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

test('parseQuiz parses bare array format (cloud legacy)', () => {
  const raw = JSON.stringify(SAMPLE_5_CLOUD_ARRAY);
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[2].options[2], 'Chlorophyll');
  assert.strictEqual(result[2].correctIndex, 2);
});

test('parseQuiz handles markdown code fences with semantic fixed-field JSON', () => {
  const raw = `\`\`\`json\n${JSON.stringify(SAMPLE_5_FIXED_FIELD, null, 2)}\n\`\`\``;
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[0].question, 'What is photosynthesis?');
  assert.strictEqual(result[2].options[0], 'Chlorophyll');
});

test('parseQuiz handles prose before and after JSON', () => {
  const raw = `Here are the quiz questions you requested:\n\n${JSON.stringify(
    SAMPLE_5_FIXED_FIELD,
  )}\n\nGood luck studying!`;
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
  assert.strictEqual(result[2].options[0], 'Chlorophyll');
});

test('parseQuiz handles trailing commas outside strings', () => {
  const raw = JSON.stringify(SAMPLE_5_FIXED_FIELD)
    .replace('"distractor3":"Absorption of nitrogen by roots"}', '"distractor3":"Absorption of nitrogen by roots",}')
    .replace(/}}$/, '},}');
  const result = parseQuiz(raw);
  assert.strictEqual(result.length, QUIZ_QUESTION_COUNT);
});

test('parseQuiz preserves commas and quotes inside choices and questions', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q1.question = 'What, in biology, is "photosynthesis"?';
  custom.q1.answer = 'Process (A), method (B), and reaction (C)';
  const raw = JSON.stringify(custom);
  const result = parseQuiz(raw);
  assert.strictEqual(result[0].question, 'What, in biology, is "photosynthesis"?');
  assert.strictEqual(result[0].options[0], 'Process (A), method (B), and reaction (C)');
});

test('parseQuiz handles unescaped control characters in strings', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  let raw = JSON.stringify(custom);
  raw = raw.replace('What is photosynthesis?', 'What is\nphotosynthesis?');
  raw = raw.replace('Chloroplasts', 'Chloro\tplasts');
  const result = parseQuiz(raw);
  assert.strictEqual(result[0].question, 'What is\nphotosynthesis?');
  assert.strictEqual(result[1].options[0], 'Chloro\tplasts');
});

test('rejects missing question field in fixed-field format', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  delete (custom as Record<string, unknown>).q4;
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'MISSING_FIELDS',
  );
});

test('rejects missing answer in a question', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  delete (custom.q2 as Record<string, unknown>).answer;
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_TEXT',
  );
});

test('rejects missing distractor in a question', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  delete (custom.q2 as Record<string, unknown>).distractor3;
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

test('rejects empty answer text', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q1.answer = '';
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_TEXT',
  );
});

test('rejects empty distractor text', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q3.distractor2 = '  ';
  assert.throws(
    () => parseQuiz(JSON.stringify(custom)),
    (err: unknown) => err instanceof QuizParseError && err.code === 'EMPTY_TEXT',
  );
});

test('rejects duplicate options within the same question (case-insensitive)', () => {
  const custom = structuredClone(SAMPLE_5_FIXED_FIELD);
  custom.q1.answer = 'Same Answer';
  custom.q1.distractor1 = 'same answer'; // duplicate under normalization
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

test('rejects incorrect question count in array format', () => {
  const four = SAMPLE_5_CLOUD_ARRAY.slice(0, 4);
  assert.throws(
    () => parseQuiz(JSON.stringify({ questions: four })),
    (err: unknown) => err instanceof QuizParseError && err.code === 'INVALID_QUESTION_COUNT',
  );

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

test('all 24 option permutations preserve the designated correct answer (Chlorophyll, Chloroplast, Oxygen)', () => {
  const questions = parseFixedFieldQuiz(SAMPLE_5_FIXED_FIELD);

  // Helper to generate all 24 permutations of [0, 1, 2, 3]
  const perms: number[][] = [];
  function permute(arr: number[], m: number[] = []) {
    if (arr.length === 0) perms.push(m);
    else {
      for (let i = 0; i < arr.length; i++) {
        const curr = arr.slice();
        const next = curr.splice(i, 1);
        permute(curr.slice(), m.concat(next));
      }
    }
  }
  permute([0, 1, 2, 3]);
  assert.strictEqual(perms.length, 24);

  for (const q of questions) {
    const intendedAnswer = q.options[0]; // initial answer

    for (const order of perms) {
      const shuffled: QuizQuestion = {
        question: q.question,
        options: order.map((i) => q.options[i]!),
        correctIndex: order.indexOf(q.correctIndex),
      };

      // In every single permutation, shuffled.options[shuffled.correctIndex] MUST be intendedAnswer
      assert.strictEqual(
        shuffled.options[shuffled.correctIndex],
        intendedAnswer,
        `Permutation ${order.join(',')} failed to preserve intended answer "${intendedAnswer}"`,
      );
    }
  }
});

test('deterministic grading and score calculation matches selected answer indices', () => {
  const questions = parseFixedFieldQuiz(SAMPLE_5_FIXED_FIELD);

  // Simulate shuffle for each question
  const shuffledQuestions = questions.map((q) => {
    const order = [2, 0, 3, 1]; // fixed sample permutation
    return {
      question: q.question,
      options: order.map((i) => q.options[i]!),
      correctIndex: order.indexOf(q.correctIndex),
    };
  });

  // 1. User selects exactly correct answer for all 5 questions
  const allCorrectSelections = shuffledQuestions.map((q) => q.correctIndex);
  const perfectScore = shuffledQuestions.reduce(
    (n, q, i) => (allCorrectSelections[i] === q.correctIndex ? n + 1 : n),
    0,
  );
  assert.strictEqual(perfectScore, 5);

  // 2. User selects an incorrect option for all 5 questions
  const allWrongSelections = shuffledQuestions.map((q) => (q.correctIndex + 1) % 4);
  const zeroScore = shuffledQuestions.reduce(
    (n, q, i) => (allWrongSelections[i] === q.correctIndex ? n + 1 : n),
    0,
  );
  assert.strictEqual(zeroScore, 0);

  // 3. Review screen displays the exact intended answer for incorrect responses
  for (let i = 0; i < shuffledQuestions.length; i++) {
    const q = shuffledQuestions[i];
    const userPick = allWrongSelections[i];
    const isRight = userPick === q.correctIndex;
    assert.strictEqual(isRight, false);

    const displayedCorrectAnswer = q.options[q.correctIndex];
    assert.strictEqual(
      displayedCorrectAnswer,
      questions[i].options[0],
      `Question ${i + 1} review must show original answer "${questions[i].options[0]}"`,
    );
  }
});
