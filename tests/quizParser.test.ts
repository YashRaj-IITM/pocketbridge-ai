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
  hasStructuralJsonLeakage,
  validateQuizQuestions,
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

test('hasStructuralJsonLeakage detects leaked JSON schema keys while preserving scientific syntax', () => {
  // Real-device observed failures:
  assert.strictEqual(
    hasStructuralJsonLeakage('Four ATP molecules, distractor2":"One ATP molecule", distractor3":"Zero ATP molecules'),
    true,
  );
  assert.strictEqual(
    hasStructuralJsonLeakage('Water and Pyruvate, distractor3":"Carbon Dioxide and Pyruvate'),
    true,
  );
  assert.strictEqual(
    hasStructuralJsonLeakage('Electron acceptor, distractor3":"Glucose Oxidizer'),
    true,
  );
  assert.strictEqual(
    hasStructuralJsonLeakage('Mitochondria, distractor2":"Cytoplasm", distractor3":"Endoplasmic Reticulum'),
    true,
  );
  assert.strictEqual(
    hasStructuralJsonLeakage('answer": "Mitochondria'),
    true,
  );
  assert.strictEqual(
    hasStructuralJsonLeakage('question": "What is ATP?'),
    true,
  );

  // Valid scientific notation, chemical formulas, ratios, brackets, quotes:
  assert.strictEqual(hasStructuralJsonLeakage('Carbon dioxide (CO2) and Water (H2O)'), false);
  assert.strictEqual(hasStructuralJsonLeakage('1:2 stoichiometric ratio'), false);
  assert.strictEqual(hasStructuralJsonLeakage('pH 7.4 buffer solution'), false);
  assert.strictEqual(hasStructuralJsonLeakage('[Fe(CN)6]4- coordination complex'), false);
  assert.strictEqual(hasStructuralJsonLeakage('Single quoted: "oxygen" molecule'), false);
  assert.strictEqual(hasStructuralJsonLeakage('Energy release: 30.5 kJ/mol'), false);
});

test('parseQuiz rejects real-device corrupted output with CORRUPTED_TEXT error', () => {
  const corruptedOutputs = [
    // Real-device observed example 1:
    JSON.stringify({
      q1: {
        question: 'What is produced during glycolysis?',
        answer: 'Two ATP molecules',
        distractor1: 'Four ATP molecules, distractor2":"One ATP molecule", distractor3":"Zero ATP molecules',
        distractor2: 'One ATP molecule',
        distractor3: 'Zero ATP molecules',
      },
      q2: SAMPLE_5_FIXED_FIELD.q2,
      q3: SAMPLE_5_FIXED_FIELD.q3,
      q4: SAMPLE_5_FIXED_FIELD.q4,
      q5: SAMPLE_5_FIXED_FIELD.q5,
    }),
    // Real-device observed example 2:
    JSON.stringify({
      q1: SAMPLE_5_FIXED_FIELD.q1,
      q2: {
        question: 'What are the products of the reaction?',
        answer: 'Water and Glucose',
        distractor1: 'Oxygen and Nitrogen',
        distractor2: 'Water and Pyruvate, distractor3":"Carbon Dioxide and Pyruvate',
        distractor3: 'Carbon Dioxide and Pyruvate',
      },
      q3: SAMPLE_5_FIXED_FIELD.q3,
      q4: SAMPLE_5_FIXED_FIELD.q4,
      q5: SAMPLE_5_FIXED_FIELD.q5,
    }),
    // Real-device observed example 3:
    JSON.stringify({
      q1: SAMPLE_5_FIXED_FIELD.q1,
      q2: SAMPLE_5_FIXED_FIELD.q2,
      q3: {
        question: 'What is the role of NAD+?',
        answer: 'Electron carrier',
        distractor1: 'Electron acceptor, distractor3":"Glucose Oxidizer',
        distractor2: 'Proton pump',
        distractor3: 'Glucose Oxidizer',
      },
      q4: SAMPLE_5_FIXED_FIELD.q4,
      q5: SAMPLE_5_FIXED_FIELD.q5,
    }),
    // Real-device observed example 4:
    JSON.stringify({
      q1: SAMPLE_5_FIXED_FIELD.q1,
      q2: SAMPLE_5_FIXED_FIELD.q2,
      q3: SAMPLE_5_FIXED_FIELD.q3,
      q4: {
        question: 'Where does aerobic respiration take place?',
        answer: 'Chloroplasts',
        distractor1: 'Mitochondria, distractor2":"Cytoplasm", distractor3":"Endoplasmic Reticulum',
        distractor2: 'Cytoplasm',
        distractor3: 'Endoplasmic Reticulum',
      },
      q5: SAMPLE_5_FIXED_FIELD.q5,
    }),
  ];

  for (const raw of corruptedOutputs) {
    assert.throws(
      () => parseQuiz(raw),
      (err: unknown) => {
        assert(err instanceof QuizParseError);
        assert.strictEqual(err.code, 'CORRUPTED_TEXT');
        return true;
      },
    );
  }
});

test('validateQuizQuestions validates array and fail-closed rejects invalid/corrupted sets', () => {
  // Valid questions
  const validQuestions = parseFixedFieldQuiz(SAMPLE_5_FIXED_FIELD);
  const result = validateQuizQuestions(validQuestions);
  assert.strictEqual(result.valid, true);

  // Non-array
  assert.strictEqual(validateQuizQuestions(null).valid, false);
  assert.strictEqual(validateQuizQuestions({}).valid, false);

  // Wrong count (4 instead of 5)
  assert.strictEqual(validateQuizQuestions(validQuestions.slice(0, 4)).valid, false);

  // Missing question text
  const missingText = JSON.parse(JSON.stringify(validQuestions));
  missingText[0].question = '   ';
  assert.strictEqual(validateQuizQuestions(missingText).valid, false);

  // Corrupted option with leaked schema
  const corrupted = JSON.parse(JSON.stringify(validQuestions));
  corrupted[1].options[2] = 'Water and Pyruvate, distractor3":"Carbon Dioxide and Pyruvate';
  assert.strictEqual(validateQuizQuestions(corrupted).valid, false);

  // Invalid correctIndex
  const badIndex = JSON.parse(JSON.stringify(validQuestions));
  badIndex[2].correctIndex = 4;
  assert.strictEqual(validateQuizQuestions(badIndex).valid, false);

  // Duplicate options
  const dupes = JSON.parse(JSON.stringify(validQuestions));
  dupes[3].options[1] = dupes[3].options[0];
  assert.strictEqual(validateQuizQuestions(dupes).valid, false);
});
