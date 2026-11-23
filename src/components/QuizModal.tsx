/**
 * Quiz modal — an on-device AI multiple-choice quiz for one note, one
 * question at a time.
 *
 * Generation starts as soon as the modal mounts and is aborted when it closes.
 * Dialog semantics: role="dialog", aria-modal, labelled by the note title,
 * Escape closes, Tab is trapped inside, focus moves in on open and returns to
 * the trigger on close.
 *
 * Flow: choose an answer -> Submit answer (locks the question and shows
 * feedback) -> Next question -> ... -> results with Restart Quiz.
 *
 * Keyboard: the answers are native radio buttons (arrow keys move between
 * them). Keys 1-4 also choose an answer. Enter on the dialog or on a chosen
 * answer submits / moves on. Typing in text fields is never intercepted
 * (there are none today; the guard keeps it that way).
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import {
  HelpCircle,
  X,
  Check,
  Loader2,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  Info,
  Cpu,
  Cloud,
} from 'lucide-react';
import { useQuiz, QUIZ_QUESTION_COUNT } from '../hooks/useQuiz';
import type { QuizStatus } from '../hooks/useQuiz';
import type { Note } from '../types';

type QuizModalProps = {
  note: Note;
  onClose: () => void;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Explanations for states where the model cannot be used. No download is started. */
const UNAVAILABLE_COPY: Record<
  Extract<QuizStatus, 'unavailable'>,
  { heading: string; body: string }
> = {
  unavailable: {
    heading: 'AI features unavailable',
    body: 'Firebase AI Logic is not configured. Add Firebase credentials to .env.local to enable AI features, or use a supported browser with on-device AI.',
  },
};

const GHOST_BUTTON = `
  inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
  text-gray-700 dark:text-gray-300
  hover:bg-gray-100 dark:hover:bg-gray-800
  focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500
  transition-colors
`;

const PRIMARY_BUTTON = `
  inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
  bg-violet-600 hover:bg-violet-700 text-white
  disabled:bg-gray-100 dark:disabled:bg-gray-800
  disabled:text-gray-400 dark:disabled:text-gray-600
  disabled:cursor-not-allowed
  focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900
  transition-colors
`;

export function QuizModal({ note, onClose }: QuizModalProps) {
  const { state, isBusy, regenerate } = useQuiz(note);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  /** The submitted choice for each question (null = not answered yet). */
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array<number | null>(QUIZ_QUESTION_COUNT).fill(null),
  );
  const [finished, setFinished] = useState(false);

  const titleId = useId();
  const bodyId = useId();
  const questionId = useId();
  const groupName = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  // Move focus into the dialog on open; restore it to the trigger on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    panelRef.current?.focus();
    return () => {
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  const { status, questions } = state;
  const total = questions?.length ?? 0;
  const hasQuiz = status === 'success' && questions !== null && total > 0;
  const question = hasQuiz ? questions[index] : undefined;
  const inQuestion = question !== undefined && !finished;

  const score = hasQuiz
    ? questions.reduce((n, q, i) => (answers[i] === q.correctIndex ? n + 1 : n), 0)
    : 0;
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  // New question (or results) on screen: send focus to its heading so screen
  // readers announce it and keyboard users start at the top.
  useEffect(() => {
    if (!hasQuiz) return;
    if (finished) resultsRef.current?.focus();
    else questionRef.current?.focus();
  }, [hasQuiz, index, finished]);

  // After submitting, move focus to the Next / See results button.
  useEffect(() => {
    if (submitted) primaryRef.current?.focus();
  }, [submitted]);

  function resetProgress() {
    setIndex(0);
    setSelected(null);
    setSubmitted(false);
    setAnswers(Array<number | null>(QUIZ_QUESTION_COUNT).fill(null));
    setFinished(false);
  }

  function choose(i: number) {
    if (submitted || !inQuestion) return;
    setSelected(i);
  }

  function submit() {
    if (submitted || selected === null || !inQuestion) return;
    setAnswers((prev) => prev.map((a, i) => (i === index ? selected : a)));
    setSubmitted(true);
  }

  function next() {
    if (!submitted) return;
    if (index >= total - 1) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setSelected(null);
    setSubmitted(false);
  }

  function handlePrimary() {
    if (submitted) next();
    else submit();
  }

  function handleRestart() {
    resetProgress();
  }

  function handleRegenerate() {
    if (isBusy) return;
    // The Regenerate / Try again button unmounts while busy; keep focus (and
    // therefore Escape and Tab handling) inside the dialog.
    panelRef.current?.focus();
    resetProgress();
    regenerate();
  }

  function isTextEntry(target: EventTarget): boolean {
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
    if (target instanceof HTMLInputElement) return target.type !== 'radio';
    return target instanceof HTMLElement && target.isContentEditable;
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }

    if (inQuestion && !e.altKey && !e.ctrlKey && !e.metaKey && !isTextEntry(e.target)) {
      // 1-4 choose an answer.
      if (e.key >= '1' && e.key <= '4') {
        const choice = Number(e.key) - 1;
        if (!submitted && choice < question.options.length) {
          e.preventDefault();
          choose(choice);
        }
        return;
      }
      // Enter on the dialog itself or on an answer radio submits / moves on.
      // (On buttons Enter keeps its normal click behaviour.)
      const onDialog = e.target === e.currentTarget;
      const onRadio = e.target instanceof HTMLInputElement && e.target.type === 'radio';
      if (e.key === 'Enter' && (onDialog || onRadio)) {
        e.preventDefault();
        handlePrimary();
        return;
      }
    }

    if (e.key !== 'Tab') return;

    const panel = panelRef.current;
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function handleBackdropMouseDown(e: MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  const isUnavailableState = status === 'unavailable';

  const isCorrect = submitted && question !== undefined && selected === question.correctIndex;

  /** Styling for one answer option. Colour is never the only signal: icons and text back it up. */
  function optionClass(i: number): string {
    const base =
      'flex items-start gap-3 w-full px-4 py-3 rounded-lg border text-left text-sm leading-snug transition-colors focus-within:ring-2 focus-within:ring-violet-500';
    if (!question) return base;
    if (!submitted) {
      return `${base} cursor-pointer ${
        selected === i
          ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-gray-900 dark:text-white'
          : 'border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
      }`;
    }
    if (i === question.correctIndex) {
      return `${base} cursor-default border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-gray-900 dark:text-white`;
    }
    if (i === selected) {
      return `${base} cursor-default border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-gray-900 dark:text-white`;
    }
    return `${base} cursor-default border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-500 opacity-70`;
  }

  const primaryLabel = submitted
    ? index >= total - 1
      ? 'See results'
      : 'Next question'
    : 'Submit answer';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-busy={isBusy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="
          w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border shadow-xl
          bg-white dark:bg-gray-900
          border-gray-200 dark:border-gray-800
          focus:outline-none
        "
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
              <HelpCircle size={18} className="text-emerald-500" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-semibold text-base text-gray-900 dark:text-white leading-snug break-words"
              >
                {note.title}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  AI quiz — hybrid inference
                </p>
                {state.source === 'on-device' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400">
                    <Cpu size={11} aria-hidden="true" /> On-device (Gemini Nano)
                  </span>
                )}
                {state.source === 'cloud' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400">
                    <Cloud size={11} aria-hidden="true" /> Cloud AI (Gemini)
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quiz"
            className="p-2 -m-1 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div id={bodyId} className="flex-1 overflow-y-auto px-6 py-5">
          {(status === 'checking' || status === 'generating') && (
            <div
              role="status"
              className="flex flex-col items-center gap-2 py-8 text-sm text-gray-600 dark:text-gray-300"
            >
              <div className="flex items-center gap-3">
                <Loader2 size={18} className="animate-spin text-violet-500" aria-hidden="true" />
                {status === 'checking'
                  ? 'Checking on-device AI availability…'
                  : `Generating ${QUIZ_QUESTION_COUNT} questions on your device…`}
              </div>
              {status === 'generating' && (
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  This can take a little while on-device.
                </p>
              )}
            </div>
          )}

          {inQuestion && (
            <div>
              {/* Progress */}
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Question {index + 1} of {total}
                </p>
              </div>
              <div className="flex gap-1.5 mb-5" aria-hidden="true">
                {Array.from({ length: total }, (_, i) => {
                  const answered = answers[i] !== null && answers[i] !== undefined;
                  const right = answered && questions?.[i]?.correctIndex === answers[i];
                  const color = answered
                    ? right
                      ? 'bg-emerald-500'
                      : 'bg-red-500'
                    : i === index
                      ? 'bg-violet-500'
                      : 'bg-gray-200 dark:bg-gray-700';
                  return <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${color}`} />;
                })}
              </div>

              <fieldset aria-labelledby={questionId} className="min-w-0">
                <h3
                  id={questionId}
                  ref={questionRef}
                  tabIndex={-1}
                  className="text-lg font-medium leading-snug text-gray-900 dark:text-white break-words whitespace-pre-wrap focus:outline-none"
                >
                  {question.question}
                </h3>

                <div className="mt-4 space-y-2">
                  {question.options.map((option, i) => {
                    const isRight = submitted && i === question.correctIndex;
                    const isWrongPick = submitted && i === selected && i !== question.correctIndex;
                    return (
                      <label key={i} className={optionClass(i)}>
                        <input
                          type="radio"
                          name={groupName}
                          value={i}
                          checked={selected === i}
                          disabled={submitted}
                          onChange={() => choose(i)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className="shrink-0 w-6 h-6 rounded-full border border-gray-300 dark:border-gray-600 flex items-center justify-center text-xs font-semibold text-gray-500 dark:text-gray-400"
                        >
                          {isRight ? (
                            <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                          ) : isWrongPick ? (
                            <X size={14} className="text-red-600 dark:text-red-400" />
                          ) : (
                            LETTERS[i]
                          )}
                        </span>
                        <span className="min-w-0 break-words whitespace-pre-wrap">
                          {option}
                          {isRight && (
                            <span className="ml-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              Correct answer
                            </span>
                          )}
                          {isWrongPick && (
                            <span className="ml-2 text-xs font-semibold text-red-700 dark:text-red-400">
                              Your answer
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Feedback (polite live region, always mounted so it is announced) */}
              <div role="status" aria-live="polite" className="mt-4">
                {submitted && (
                  <div
                    className={`p-3 rounded-lg border text-sm leading-relaxed ${
                      isCorrect
                        ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                    }`}
                  >
                    <p className="font-medium">{isCorrect ? 'Correct!' : 'Not quite.'}</p>
                    {!isCorrect && (
                      <p className="mt-1 break-words">
                        The correct answer is{' '}
                        <span className="font-semibold">
                          {LETTERS[question.correctIndex]}.{' '}
                          {question.options[question.correctIndex]}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <p className="mt-4 text-xs text-gray-400 dark:text-gray-500">
                {submitted
                  ? 'Answers are locked once submitted.'
                  : 'Tip: press 1–4 to choose an answer, then use Submit answer.'}{' '}
                {state.source === 'on-device'
                  ? "Generated by Chrome's on-device model."
                  : state.source === 'cloud'
                    ? 'Your note was sent to cloud AI (Gemini) for generation.'
                    : 'Generated by AI.'}{' '}
                It can make mistakes, so check anything important against your note.
              </p>
            </div>
          )}

          {hasQuiz && finished && (
            <div>
              <div className="text-center py-2">
                <h3
                  ref={resultsRef}
                  tabIndex={-1}
                  className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 focus:outline-none"
                >
                  Quiz complete
                </h3>
                <p
                  role="status"
                  className="mt-2 text-4xl font-semibold text-gray-900 dark:text-white"
                >
                  {score} / {total}
                </p>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{percent}% correct</p>
              </div>

              <ol className="mt-5 space-y-2">
                {questions.map((q, i) => {
                  const right = answers[i] === q.correctIndex;
                  return (
                    <li
                      key={i}
                      className="flex items-start gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 text-sm"
                    >
                      <span
                        aria-hidden="true"
                        className={`shrink-0 w-5 h-5 mt-0.5 rounded-full flex items-center justify-center ${
                          right
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                            : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                        }`}
                      >
                        {right ? <Check size={12} /> : <X size={12} />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-gray-900 dark:text-white break-words">
                          <span className="sr-only">{right ? 'Correct. ' : 'Incorrect. '}</span>
                          {i + 1}. {q.question}
                        </p>
                        {!right && (
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 break-words">
                            Correct answer: {q.options[q.correctIndex]}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {isUnavailableState && (
            <div
              role="status"
              className="flex gap-3 p-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40"
            >
              <Info size={18} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  {UNAVAILABLE_COPY[status].heading}
                </p>
                <p className="mt-1 text-sm text-amber-700 dark:text-amber-400/90 leading-relaxed">
                  {UNAVAILABLE_COPY[status].body}
                </p>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div
              role="alert"
              className="flex gap-3 p-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40"
            >
              <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-600 dark:text-red-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-red-800 dark:text-red-300">
                  Couldn't generate a quiz
                </p>
                <p className="mt-1 text-sm text-red-700 dark:text-red-400 leading-relaxed break-words">
                  {state.errorMessage ?? 'Unknown error'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
          {!isBusy && (
            <button type="button" onClick={handleRegenerate} className={GHOST_BUTTON}>
              <RefreshCw size={14} aria-hidden="true" />
              {status === 'success' ? 'New questions' : 'Try again'}
            </button>
          )}

          {hasQuiz && finished && (
            <button type="button" onClick={handleRestart} className={PRIMARY_BUTTON}>
              <RotateCcw size={14} aria-hidden="true" />
              Restart Quiz
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={hasQuiz ? GHOST_BUTTON : PRIMARY_BUTTON}
          >
            Close
          </button>

          {inQuestion && (
            <button
              ref={primaryRef}
              type="button"
              onClick={handlePrimary}
              disabled={!submitted && selected === null}
              title={!submitted && selected === null ? 'Choose an answer first' : undefined}
              className={PRIMARY_BUTTON}
            >
              {primaryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
