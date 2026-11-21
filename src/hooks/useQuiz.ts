/**
 * useQuiz — generates exactly five multiple-choice questions from a note with
 * Chrome's on-device LanguageModel (Prompt API).
 *
 * Rules (same as useExplainNote / useFlashcards):
 *  - Never simulates a response and never falls back to a cloud provider.
 *  - Calls availability() first and only calls create() when it returns
 *    'available', so it can never start a model download.
 *  - Always destroys the session in `finally`.
 *  - Aborts in-flight work and ignores late results when the component
 *    unmounts (modal closed) or the note changes.
 *
 * Extra for quiz:
 *  - Asks the model for JSON via `responseConstraint` (a JSON Schema). If the
 *    browser rejects that option the prompt is retried once without it.
 *  - The model's output is ALWAYS parsed and validated. Anything that is not
 *    exactly five valid questions is an error, never a partial success.
 *  - Options are shuffled per-question so the correct answer is not always
 *    in the same position (correctIndex is updated after the shuffle).
 */
import { useState, useEffect, useCallback } from 'react';
import type { LanguageModelAvailabilityOptions, LanguageModelSession } from '../types/languageModel.d.ts';
import type { Note } from '../types';

export const QUIZ_QUESTION_COUNT = 5;
export const QUIZ_OPTION_COUNT = 4;
export type QuizQuestion = { question: string; options: string[]; correctIndex: number };
export type QuizStatus = 'checking' | 'generating' | 'success' | 'api-not-supported' | 'downloadable' | 'downloading' | 'unavailable' | 'error';
export type QuizState = { status: QuizStatus; questions: QuizQuestion[] | null; errorMessage: string | null };
type QuizInput = Pick<Note, 'title' | 'content'>;
const checking: QuizState = { status: 'checking', questions: null, errorMessage: null };
const modelOptions: LanguageModelAvailabilityOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};
const systemPrompt = `Create exactly five distinct multiple-choice study questions based only on the supplied note. Each question must have exactly four distinct, plausible options and one correct answer. Use different concepts from the note; do not invent facts. Reply ONLY with JSON in this shape: {"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0}]}. correctIndex is zero-based (0 to 3). No markdown.`;
const schema: Record<string, unknown> = {
  type: 'object', properties: { questions: { type: 'array', minItems: 5, maxItems: 5,
    items: { type: 'object', properties: {
      question: { type: 'string' }, options: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'string' } },
      correctIndex: { type: 'integer', minimum: 0, maximum: 3 },
    }, required: ['question', 'options', 'correctIndex'], additionalProperties: false },
  } }, required: ['questions'], additionalProperties: false,
};
const normalized = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const errorText = (e: unknown) => e instanceof Error ? (e.name === 'QuotaExceededError' ? 'This note is too long for the on-device model. Try a shorter note.' : e.message || e.name) : String(e);

export function parseQuiz(raw: string): QuizQuestion[] {
  let source = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try { parsed = JSON.parse(source); }
  catch {
    const start = source.indexOf('{'); const end = source.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('The model did not return valid JSON.');
    source = source.slice(start, end + 1);
    try { parsed = JSON.parse(source); } catch { throw new Error('The model did not return valid JSON.'); }
  }
  if (typeof parsed !== 'object' || parsed === null || !('questions' in parsed)) throw new Error('The model did not return a questions list.');
  const list = (parsed as { questions: unknown }).questions;
  if (!Array.isArray(list) || list.length !== QUIZ_QUESTION_COUNT) throw new Error('The model must return exactly five questions.');
  const seen = new Set<string>();
  return list.map((item: unknown, i: number): QuizQuestion => {
    if (typeof item !== 'object' || item === null) throw new Error(`Question ${i + 1} has an invalid format.`);
    const q = item as Record<string, unknown>;
    const question = typeof q.question === 'string' ? q.question.trim() : '';
    if (!question || !normalized(question) || seen.has(normalized(question))) throw new Error(`Question ${i + 1} is empty or repeated.`);
    seen.add(normalized(question));
    if (!Array.isArray(q.options) || q.options.length !== QUIZ_OPTION_COUNT || q.options.some((o: unknown) => typeof o !== 'string' || !o.trim())) throw new Error(`Question ${i + 1} needs four nonempty options.`);
    const options = (q.options as string[]).map((o) => o.trim());
    if (new Set(options.map(normalized)).size !== QUIZ_OPTION_COUNT || options.some((o) => !normalized(o))) throw new Error(`Question ${i + 1} has duplicate options.`);
    const correctIndex = q.correctIndex;
    if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) throw new Error(`Question ${i + 1} has an invalid answer index.`);
    return { question, options, correctIndex };
  });
}
function shuffle(questions: QuizQuestion[]): QuizQuestion[] {
  return questions.map((q) => {
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return { question: q.question, options: order.map((i) => q.options[i]!), correctIndex: order.indexOf(q.correctIndex) };
  });
}
async function promptQuiz(session: LanguageModelSession, prompt: string, signal: AbortSignal): Promise<string> {
  try { return await session.prompt(prompt, { signal, responseConstraint: schema }); }
  catch (e) {
    signal.throwIfAborted();
    // Only retry when the browser does not support the responseConstraint option.
    if (!(e instanceof TypeError) && !(e instanceof DOMException && e.name === 'NotSupportedError')) throw e;
    return session.prompt(prompt, { signal });
  }
}
async function generate(note: QuizInput, signal: AbortSignal, onGenerating: () => void): Promise<QuizState> {
  const api = window.LanguageModel;
  if (!api) return { status: 'api-not-supported', questions: null, errorMessage: null };
  let session: Awaited<ReturnType<typeof api.create>> | undefined;
  try {
    if (!note.content.trim()) throw new Error('This note has no content to quiz you on.');
    const availability = await api.availability(modelOptions);
    signal.throwIfAborted();
    if (availability !== 'available') {
      if (availability === 'downloadable' || availability === 'downloading' || availability === 'unavailable') return { status: availability, questions: null, errorMessage: null };
      throw new Error(`Unexpected model availability: ${String(availability)}`);
    }
    onGenerating();
    session = await api.create({ ...modelOptions, initialPrompts: [{ role: 'system', content: systemPrompt }], signal });
    signal.throwIfAborted();
    const result = await promptQuiz(session, `Title: ${note.title}\n\nNote:\n${note.content}\n\nCreate exactly five multiple-choice questions.`, signal);
    signal.throwIfAborted();
    return { status: 'success', questions: shuffle(parseQuiz(result)), errorMessage: null };
  } catch (e) { return { status: 'error', questions: null, errorMessage: errorText(e) }; }
  finally { try { session?.destroy(); } catch { /* Ignore cleanup errors. */ } }
}
export function useQuiz(note: QuizInput) {
  const { title, content } = note;
  const [state, setState] = useState<QuizState>(checking);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void generate({ title, content }, controller.signal, () => {
      if (!controller.signal.aborted) setState({ status: 'generating', questions: null, errorMessage: null });
    }).then((next) => { if (!controller.signal.aborted) setState(next); });
    return () => controller.abort();
  }, [title, content, attempt]);
  const isBusy = state.status === 'checking' || state.status === 'generating';
  const regenerate = useCallback(() => { if (!isBusy) { setState(checking); setAttempt((n) => n + 1); } }, [isBusy]);
  return { state, isBusy, regenerate };
}
