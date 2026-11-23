/**
 * Deterministic review and grading utilities for PocketBridge AI quizzes.
 *
 * All operations here are strictly deterministic and purely local.
 * Never invokes AI, never mutates input parameters.
 */
import type { QuizQuestion } from './quizParser';
import type { SavedQuizQuestion } from '../types';

export interface MissedQuestion {
  /** 0-based index of the question in the original quiz */
  questionIndex: number;
  question: string;
  options: string[];
  correctIndex: number;
  submittedIndex: number | null;
  studentAnswer: string | null;
  correctAnswer: string;
}

/**
 * Deterministically extracts missed questions from a set of questions and answers.
 * A question is missed if submitted answer !== correctIndex (including null/unanswered).
 *
 * Does not mutate input arrays or objects.
 */
export function extractMissedQuestions(
  questions: (QuizQuestion | SavedQuizQuestion)[],
  answers: (number | null)[],
): MissedQuestion[] {
  const missed: MissedQuestion[] = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q) continue;
    const submitted = answers[i] ?? null;
    if (submitted !== q.correctIndex) {
      missed.push({
        questionIndex: i,
        question: q.question,
        options: [...q.options],
        correctIndex: q.correctIndex,
        submittedIndex: submitted,
        studentAnswer:
          submitted !== null && submitted >= 0 && submitted < q.options.length
            ? q.options[submitted] ?? null
            : null,
        correctAnswer: q.options[q.correctIndex] ?? '',
      });
    }
  }
  return missed;
}

/**
 * Computes deterministic score from questions and answers.
 * Returns score, total questions count, and percentage integer.
 */
export function computeQuizScore(
  questions: (QuizQuestion | SavedQuizQuestion)[],
  answers: (number | null)[],
): { score: number; total: number; percent: number } {
  const total = questions.length;
  if (total === 0) return { score: 0, total: 0, percent: 0 };
  let score = 0;
  for (let i = 0; i < total; i++) {
    if (questions[i] && answers[i] === questions[i]!.correctIndex) {
      score++;
    }
  }
  return {
    score,
    total,
    percent: Math.round((score / total) * 100),
  };
}
