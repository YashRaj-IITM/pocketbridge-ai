/**
 * Flashcards modal — shows five on-device AI flashcards for one note, one at a
 * time. The question is shown first; the card flips to reveal the answer.
 *
 * Generation starts as soon as the modal mounts and is aborted when it closes.
 * Dialog semantics: role="dialog", aria-modal, labelled by the note title,
 * Escape closes, Tab is trapped inside, focus moves in on open and returns to
 * the trigger on close.
 *
 * Keyboard: Left/Right arrows move between cards. Space or Enter flips the
 * card (when the dialog itself or the flip button has focus). The visual card
 * is hidden from assistive tech; a polite live region reads the current face.
 */
import { useEffect, useId, useRef, useState, useMemo } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import {
  BookOpen,
  X,
  Loader2,
  RefreshCw,
  RotateCw,
  AlertTriangle,
  Info,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Cloud,
  Check,
} from 'lucide-react';
import { useFlashcards, FLASHCARD_COUNT } from '../hooks/useFlashcards';
import type { FlashcardsStatus } from '../hooks/useFlashcards';
import type { Note } from '../types';
import { getStudyMaterialForNote } from '../lib/storage';

type FlashcardsModalProps = {
  note: Note;
  onClose: () => void;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Explanations for states where the model cannot be used. No download is started. */
const UNAVAILABLE_COPY: Record<
  Extract<FlashcardsStatus, 'unavailable'>,
  { heading: string; body: string }
> = {
  unavailable: {
    heading: 'AI features unavailable',
    body: 'Firebase AI Logic is not configured. Add Firebase credentials to .env.local to enable AI features, or use a supported browser with on-device AI.',
  },
};

const FACE_BASE =
  'absolute inset-0 flex overflow-y-auto rounded-xl border p-6 text-center';

export function FlashcardsModal({ note, onClose }: FlashcardsModalProps) {
  const initialSaved = useMemo(() => {
    return getStudyMaterialForNote(note.id)?.flashcards ?? null;
  }, [note.id]);

  const { state, isBusy, regenerate, isFromSaved } = useFlashcards(note, initialSaved);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const titleId = useId();
  const bodyId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  // Move focus into the dialog on open; restore it to the trigger on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    panelRef.current?.focus();
    return () => {
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  const { status, cards } = state;
  const total = cards?.length ?? 0;
  const card = status === 'success' ? cards?.[index] : undefined;

  function flip() {
    setRevealed((r) => !r);
  }

  function goTo(next: number) {
    if (next < 0 || next >= total) return;
    setIndex(next);
    setRevealed(false);
  }

  function handleRegenerate() {
    if (isBusy) return;
    // The Regenerate / Try again button unmounts while busy; keep focus (and
    // therefore Escape and Tab handling) inside the dialog.
    panelRef.current?.focus();
    setIndex(0);
    setRevealed(false);
    regenerate();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }

    if (card && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(index + 1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(index - 1);
        return;
      }
      // Buttons handle Space/Enter natively; this covers focus on the dialog itself.
      if ((e.key === ' ' || e.key === 'Enter') && e.target === e.currentTarget) {
        e.preventDefault();
        flip();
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

  // aria-disabled (not `disabled`) keeps the button focusable, so keyboard
  // focus is never dropped when the first or last card is reached.
  const navButtonClass = (atLimit: boolean) => `
    inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg
    text-gray-700 dark:text-gray-300
    focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500
    transition-colors
    ${atLimit ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}
  `;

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
            <div className="w-9 h-9 shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-center">
              <BookOpen size={18} className="text-blue-500" aria-hidden="true" />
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
                  {isFromSaved ? 'Saved flashcards' : 'AI flashcards — hybrid inference'}
                </p>
                {state.source === 'on-device' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400">
                    <Cpu size={11} aria-hidden="true" />
                    {isFromSaved ? 'Saved · On-device (Gemini Nano)' : 'On-device (Gemini Nano)'}
                  </span>
                )}
                {state.source === 'cloud' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400">
                    <Cloud size={11} aria-hidden="true" />
                    {isFromSaved ? 'Saved · Cloud AI (Gemini)' : 'Cloud AI (Gemini)'}
                  </span>
                )}
                {isFromSaved && !state.source && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                    <Check size={11} aria-hidden="true" />
                    Saved
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flashcards"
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
                  : `Generating ${FLASHCARD_COUNT} flashcards on your device…`}
              </div>
              {status === 'generating' && (
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  This can take a little while on-device.
                </p>
              )}
            </div>
          )}

          {card && (
            <div>
              {/* Progress */}
              <div className="flex gap-1.5 mb-4" aria-hidden="true">
                {Array.from({ length: total }, (_, i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i <= index ? 'bg-violet-500' : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  />
                ))}
              </div>

              {/* Screen readers get the current face through this live region. */}
              <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {`Card ${index + 1} of ${total}. ${revealed ? 'Answer' : 'Question'}: ${
                  revealed ? card.answer : card.question
                }`}
              </div>

              {/* Card (visual only; click is a mouse shortcut for the flip button) */}
              <div
                aria-hidden="true"
                className="relative h-64 sm:h-72"
                style={{ perspective: '1200px' }}
              >
                <div
                  onClick={flip}
                  className="relative h-full w-full cursor-pointer transition-transform duration-500 motion-reduce:transition-none"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  <div
                    className={`${FACE_BASE} bg-gray-50 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700`}
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <div className="m-auto w-full">
                      <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3">
                        Question
                      </p>
                      <p className="text-lg font-medium leading-snug text-gray-900 dark:text-white break-words whitespace-pre-wrap">
                        {card.question}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`${FACE_BASE} bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800`}
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  >
                    <div className="m-auto w-full">
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3">
                        Answer
                      </p>
                      <p className="text-base leading-relaxed text-gray-900 dark:text-gray-100 break-words whitespace-pre-wrap">
                        {card.answer}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Flip */}
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={flip}
                  className="
                    inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
                    border border-gray-200 dark:border-gray-700
                    text-gray-800 dark:text-gray-200
                    hover:bg-gray-100 dark:hover:bg-gray-800
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500
                    transition-colors
                  "
                >
                  <RotateCw size={14} aria-hidden="true" />
                  {revealed ? 'Show question' : 'Show answer'}
                </button>
              </div>

              {/* Navigation */}
              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => goTo(index - 1)}
                  aria-disabled={index === 0}
                  className={navButtonClass(index === 0)}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  Previous
                </button>
                <span className="text-sm text-gray-500 dark:text-gray-400" aria-hidden="true">
                  {index + 1} of {total}
                </span>
                <button
                  type="button"
                  onClick={() => goTo(index + 1)}
                  aria-disabled={index === total - 1}
                  className={navButtonClass(index === total - 1)}
                >
                  Next
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>

              <p className="mt-4 text-xs text-gray-400 dark:text-gray-500">
                {state.source === 'on-device'
                  ? "Generated by Chrome's on-device model."
                  : state.source === 'cloud'
                    ? 'Your note was sent to cloud AI (Gemini) for generation.'
                    : 'Generated by AI.'}{' '}
                It can make mistakes, so check anything important against your note. Tip: use the
                arrow keys to move between cards.
              </p>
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
                  Couldn't generate flashcards
                </p>
                <p className="mt-1 text-sm text-red-700 dark:text-red-400 leading-relaxed break-words">
                  {state.errorMessage ?? 'Unknown error'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
          {!isBusy && (
            <button
              type="button"
              onClick={handleRegenerate}
              className="
                inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
                text-gray-700 dark:text-gray-300
                hover:bg-gray-100 dark:hover:bg-gray-800
                focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500
                transition-colors
              "
            >
              <RefreshCw size={14} aria-hidden="true" />
              {status === 'success' ? 'Regenerate' : 'Try again'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="
              px-4 py-2 text-sm font-medium rounded-lg
              bg-violet-600 hover:bg-violet-700 text-white
              focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900
              transition-colors
            "
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
