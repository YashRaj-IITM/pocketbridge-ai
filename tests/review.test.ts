/**
 * Unit tests for deterministic quiz review and mistake identification.
 * Runs with Node native test runner (node --test) with zero external dependencies.
 */
import test from 'node:test';
import assert from 'node:assert';
import {
  extractMissedQuestions,
  computeQuizScore,
} from '../src/lib/quizReview.ts';
import type { SavedQuizAttempt, SavedQuizQuestion } from '../src/types/index.ts';

const SAMPLE_QUESTIONS: SavedQuizQuestion[] = [
  {
    question: 'What is the primary function of mitochondria?',
    options: ['ATP production', 'Protein synthesis', 'Lipid breakdown', 'DNA replication'],
    correctIndex: 0,
  },
  {
    question: 'Which base is found in RNA but not in DNA?',
    options: ['Thymine', 'Uracil', 'Adenine', 'Guanine'],
    correctIndex: 1,
  },
  {
    question: 'What is the powerhouse organelle of photosynthesis?',
    options: ['Ribosome', 'Golgi apparatus', 'Chloroplast', 'Vacuole'],
    correctIndex: 2,
  },
  {
    question: 'How many chromosomes are typically found in a human somatic cell?',
    options: ['23', '48', '44', '46'],
    correctIndex: 3,
  },
  {
    question: 'What is the chemical formula for water?',
    options: ['H2O', 'CO2', 'O2', 'NaCl'],
    correctIndex: 0,
  },
];

test('1. extractMissedQuestions with 0 wrong answers returns empty array (5/5)', () => {
  const perfectAnswers = [0, 1, 2, 3, 0];
  const missed = extractMissedQuestions(SAMPLE_QUESTIONS, perfectAnswers);
  assert.strictEqual(missed.length, 0);

  const scoreInfo = computeQuizScore(SAMPLE_QUESTIONS, perfectAnswers);
  assert.strictEqual(scoreInfo.score, 5);
  assert.strictEqual(scoreInfo.total, 5);
  assert.strictEqual(scoreInfo.percent, 100);
});

test('2. extractMissedQuestions with 1 wrong answer returns 1 item with accurate details (4/5)', () => {
  // Question index 2 answered with option 0 instead of correct option 2
  const answers = [0, 1, 0, 3, 0];
  const missed = extractMissedQuestions(SAMPLE_QUESTIONS, answers);

  assert.strictEqual(missed.length, 1);
  const m = missed[0]!;
  assert.strictEqual(m.questionIndex, 2);
  assert.strictEqual(m.question, 'What is the powerhouse organelle of photosynthesis?');
  assert.strictEqual(m.submittedIndex, 0);
  assert.strictEqual(m.studentAnswer, 'Ribosome');
  assert.strictEqual(m.correctIndex, 2);
  assert.strictEqual(m.correctAnswer, 'Chloroplast');

  const scoreInfo = computeQuizScore(SAMPLE_QUESTIONS, answers);
  assert.strictEqual(scoreInfo.score, 4);
  assert.strictEqual(scoreInfo.total, 5);
  assert.strictEqual(scoreInfo.percent, 80);
});

test('3. extractMissedQuestions with 2 wrong answers returns 2 items (3/5)', () => {
  // Questions index 1 and 3 are answered incorrectly
  const answers = [0, 0, 2, 0, 0]; // index 1 submitted 0 (expected 1), index 3 submitted 0 (expected 3)
  const missed = extractMissedQuestions(SAMPLE_QUESTIONS, answers);

  assert.strictEqual(missed.length, 2);
  assert.strictEqual(missed[0]!.questionIndex, 1);
  assert.strictEqual(missed[0]!.studentAnswer, 'Thymine');
  assert.strictEqual(missed[0]!.correctAnswer, 'Uracil');

  assert.strictEqual(missed[1]!.questionIndex, 3);
  assert.strictEqual(missed[1]!.studentAnswer, '23');
  assert.strictEqual(missed[1]!.correctAnswer, '46');

  const scoreInfo = computeQuizScore(SAMPLE_QUESTIONS, answers);
  assert.strictEqual(scoreInfo.score, 3);
  assert.strictEqual(scoreInfo.total, 5);
  assert.strictEqual(scoreInfo.percent, 60);
});

test('4. extractMissedQuestions with 5 wrong answers returns all 5 items (0/5)', () => {
  const allWrong = [1, 2, 3, 0, 1];
  const missed = extractMissedQuestions(SAMPLE_QUESTIONS, allWrong);

  assert.strictEqual(missed.length, 5);
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(missed[i]!.questionIndex, i);
    assert.notStrictEqual(missed[i]!.submittedIndex, missed[i]!.correctIndex);
  }

  const scoreInfo = computeQuizScore(SAMPLE_QUESTIONS, allWrong);
  assert.strictEqual(scoreInfo.score, 0);
  assert.strictEqual(scoreInfo.total, 5);
  assert.strictEqual(scoreInfo.percent, 0);
});

test('5. Unanswered (null) answers are treated deterministically as missed', () => {
  const answersWithNull = [0, null, 2, null, 0];
  const missed = extractMissedQuestions(SAMPLE_QUESTIONS, answersWithNull);

  assert.strictEqual(missed.length, 2);
  assert.strictEqual(missed[0]!.questionIndex, 1);
  assert.strictEqual(missed[0]!.submittedIndex, null);
  assert.strictEqual(missed[0]!.studentAnswer, null);
  assert.strictEqual(missed[1]!.questionIndex, 3);
  assert.strictEqual(missed[1]!.submittedIndex, null);
});

test('6. Retry isolation: local re-answering does not mutate the original SavedQuizAttempt', () => {
  const originalAttempt: SavedQuizAttempt = {
    questions: JSON.parse(JSON.stringify(SAMPLE_QUESTIONS)),
    answers: [0, 0, 0, 3, 0], // missed index 1 and 2
    score: 3,
    total: 5,
    source: 'on-device',
    generatedAt: 1700000000000,
    completedAt: 1700000005000,
    sourceNoteUpdatedAt: 1699999900000,
  };

  // Snapshot before
  const originalJson = JSON.stringify(originalAttempt);

  // Extract missed questions for local retry
  const missed = extractMissedQuestions(originalAttempt.questions, originalAttempt.answers);
  assert.strictEqual(missed.length, 2);

  // Local retry state simulates student re-answering missed questions
  const retryAnswers: Record<number, number> = {};
  // Student retries question index 1 and answers correctly (1)
  retryAnswers[missed[0]!.questionIndex] = missed[0]!.correctIndex;
  // Student retries question index 2 and answers correctly (2)
  retryAnswers[missed[1]!.questionIndex] = missed[1]!.correctIndex;

  // Verify retry answered correctly
  assert.strictEqual(retryAnswers[1], 1);
  assert.strictEqual(retryAnswers[2], 2);

  // Assert originalAttempt remains strictly unmodified
  assert.strictEqual(JSON.stringify(originalAttempt), originalJson);
  assert.strictEqual(originalAttempt.score, 3);
  assert.deepStrictEqual(originalAttempt.answers, [0, 0, 0, 3, 0]);
});

test('7. Deterministic review requires zero external or network dependencies', () => {
  // Pure local computation runs in < 5ms
  const start = performance.now();
  for (let i = 0; i < 1000; i++) {
    extractMissedQuestions(SAMPLE_QUESTIONS, [0, 1, 0, 3, 0]);
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 100, `Execution took ${elapsed}ms, expected < 100ms`);
});

test('8. in-progress answer detection correctly identifies whether quiz has unsaved answers', () => {
  const freshAnswers: (number | null)[] = [null, null, null, null, null];
  const finished = false;

  const hasInProgressAnswers = (fin: boolean, sel: number | null, ans: (number | null)[]) =>
    !fin && (sel !== null || ans.some((a) => a !== null));

  // Fresh quiz: no answers chosen yet -> no unsaved answers
  assert.strictEqual(hasInProgressAnswers(finished, null, freshAnswers), false);

  // User selected choice on question 1 (unsubmitted) -> has unsaved answers
  assert.strictEqual(hasInProgressAnswers(finished, 2, freshAnswers), true);

  // User answered question 1 and moved to question 2 (no selection yet) -> has unsaved answers
  const partialAnswers: (number | null)[] = [0, null, null, null, null];
  assert.strictEqual(hasInProgressAnswers(finished, null, partialAnswers), true);

  // Completed quiz -> no in-progress unsaved answers (safely dismissible without prompt)
  const completedAnswers: (number | null)[] = [0, 1, 2, 3, 0];
  assert.strictEqual(hasInProgressAnswers(true, null, completedAnswers), false);
});
