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
  Layers,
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
  const [isProlongedWait, setIsProlongedWait] = useState(false);

  useEffect(() => {
    if (state.status !== 'generating') return;
    const timer = setTimeout(() => setIsProlongedWait(true), 4000);
    return () => {
      clearTimeout(timer);
      setIsProlongedWait(false);
    };
  }, [state.status]);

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
    inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl
    text-[#1F2328] dark:text-[#E8E6E1] min-h-[44px] min-w-[110px]
    border border-[#DDD8CD] dark:border-[#34373D] bg-[#FCFBF8] dark:bg-[#1E2024]
    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
    transition-colors shadow-2xs
    ${atLimit ? 'opacity-35 cursor-not-allowed bg-[#F0EDE5] dark:bg-[#25282D] border-transparent' : 'hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]'}
  `;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-2xs"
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
          w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl sm:rounded-2xl border shadow-lg
          bg-[#FCFBF8] dark:bg-[#1E2024]
          border-[#DDD8CD] dark:border-[#34373D]
          focus:outline-none
        "
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-[#DDD8CD] dark:border-[#34373D]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-[#F0EDE5] dark:bg-[#25282D] border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Layers size={20} className="text-[#1F3A5F] dark:text-[#8FB0E0]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-serif font-semibold text-base sm:text-lg text-[#1F2328] dark:text-[#E8E6E1] leading-snug break-words"
              >
                {note.title}
              </h2>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                  {isFromSaved ? 'Saved in this browser' : 'AI Flashcards'}
                </span>
                {state.source === 'on-device' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200/80 dark:border-teal-800 shadow-2xs font-mono">
                    <Cpu size={12} aria-hidden="true" />
                    {isFromSaved ? 'Saved in browser · On-device' : 'On-device · Gemini Nano'}
                  </span>
                )}
                {state.source === 'cloud' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shadow-2xs font-mono">
                    <Cloud size={12} aria-hidden="true" />
                    {isFromSaved ? 'Saved in browser · Cloud AI' : 'Cloud AI · Gemini'}
                  </span>
                )}
                {isFromSaved && !state.source && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs">
                    <Check size={12} aria-hidden="true" />
                    Saved in this browser
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flashcards"
            className="p-2 -m-1 rounded-lg text-[#5B6068] dark:text-[#A3A7AE] hover:text-[#1F2328] dark:hover:text-[#E8E6E1] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8] transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div id={bodyId} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 sm:py-6">
          {(status === 'checking' || status === 'generating') && (
            <div
              role="status"
              className="flex flex-col items-center gap-3 py-12 text-sm text-slate-600 dark:text-slate-300 text-center"
            >
              <div className="flex items-center gap-3">
                <Loader2 size={20} className="animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {status === 'checking'
                    ? 'Checking AI availability…'
                    : `Generating ${FLASHCARD_COUNT} flashcards…`}
                </span>
              </div>
              {status === 'generating' && isProlongedWait && (
                <p className="text-xs text-slate-500 dark:text-slate-400 animate-fadeIn">
                  Still working — this may take a little longer.
                </p>
              )}
            </div>
          )}

          {card && (
            <div>
              {/* Progress */}
              <div className="flex gap-1.5 mb-5" aria-hidden="true">
                {Array.from({ length: total }, (_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      i <= index ? 'bg-[#1F3A5F] dark:bg-[#8FB0E0]' : 'bg-[#DDD8CD] dark:bg-[#34373D]'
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

              {/* Card (visual only; click is a mouse/touch shortcut for the flip button) */}
              <div
                aria-hidden="true"
                className="relative h-68 sm:h-76 select-none"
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
                  {/* Front Face: Question */}
                  <div
                    className={`${FACE_BASE} bg-[#FCFBF8] dark:bg-[#1E2024] border-[#DDD8CD] dark:border-[#34373D] shadow-xs rounded-2xl flex flex-col justify-between`}
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#5B6068] dark:text-[#A3A7AE] pb-2">
                      <span>Question</span>
                      <span className="font-mono tabular-nums">Card {index + 1} of {total}</span>
                    </div>

                    <div className="my-auto px-2">
                      <p className="font-serif text-base sm:text-lg font-medium leading-relaxed text-[#1F2328] dark:text-[#E8E6E1] break-words whitespace-pre-wrap">
                        {card.question}
                      </p>
                    </div>

                    <div className="pt-2 text-center text-[11px] font-medium text-[#5B6068] dark:text-[#A3A7AE] flex items-center justify-center gap-1.5">
                      <RotateCw size={12} aria-hidden="true" />
                      <span>Click or press Space to flip</span>
                    </div>
                  </div>

                  {/* Back Face: Answer */}
                  <div
                    className={`${FACE_BASE} bg-[#F0EDE5] dark:bg-[#25282D] border-[#DDD8CD] dark:border-[#34373D] shadow-xs rounded-2xl flex flex-col justify-between`}
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#1F3A5F] dark:text-[#8FB0E0] pb-2">
                      <span>Answer</span>
                      <span className="font-mono tabular-nums">Card {index + 1} of {total}</span>
                    </div>

                    <div className="my-auto px-2">
                      <p className="text-base sm:text-lg leading-relaxed text-[#1F2328] dark:text-[#E8E6E1] break-words whitespace-pre-wrap font-normal">
                        {card.answer}
                      </p>
                    </div>

                    <div className="pt-2 text-center text-[11px] font-medium text-[#1F3A5F] dark:text-[#8FB0E0] flex items-center justify-center gap-1.5">
                      <RotateCw size={12} aria-hidden="true" />
                      <span>Click or press Space to flip back</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Flip Button */}
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={flip}
                  className="
                    inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl
                    border border-[#DDD8CD] dark:border-[#34373D]
                    text-[#1F2328] dark:text-[#E8E6E1]
                    bg-[#FCFBF8] hover:bg-[#F0EDE5] dark:bg-[#1E2024] dark:hover:bg-[#25282D]
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                    min-h-[44px] transition-colors shadow-2xs
                  "
                >
                  <RotateCw size={15} aria-hidden="true" />
                  {revealed ? 'Show question' : 'Show answer'}
                </button>
              </div>

              {/* Navigation Bar */}
              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goTo(index - 1)}
                  aria-disabled={index === 0}
                  className={navButtonClass(index === 0)}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                  Previous
                </button>
                <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 tabular-nums text-center" aria-hidden="true">
                  Card {index + 1} of {total}
                </span>
                <button
                  type="button"
                  onClick={() => goTo(index + 1)}
                  aria-disabled={index === total - 1}
                  className={navButtonClass(index === total - 1)}
                >
                  Next
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-gray-800/80 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <Info size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                <p>
                  Tip: Use ← → keys to move between cards, Space to flip. Check important facts against your source note.
                </p>
              </div>
            </div>
          )}

          {isUnavailableState && (
            <div
              role="status"
              className="flex gap-3 p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40"
            >
              <Info size={18} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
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
              className="flex gap-3 p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40"
            >
              <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-600 dark:text-red-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-red-800 dark:text-red-300">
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
        <div className="flex items-center justify-end gap-2.5 px-5 sm:px-6 py-3.5 sm:py-4 border-t border-[#DDD8CD] dark:border-[#34373D]">
          {isBusy && (
            <button
              type="button"
              onClick={onClose}
              className="
                inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg
                text-[#5B6068] dark:text-[#A3A7AE]
                hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
                focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                transition-colors min-h-[40px]
              "
            >
              Cancel
            </button>
          )}

          {!isBusy && (
            <button
              type="button"
              onClick={handleRegenerate}
              className="
                inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
                text-[#1F2328] dark:text-[#E8E6E1]
                border border-[#DDD8CD] dark:border-[#34373D]
                bg-[#FCFBF8] dark:bg-[#1E2024]
                hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
                focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                transition-colors min-h-[40px]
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
              px-5 py-2 text-sm font-semibold rounded-lg
              bg-[#1F3A5F] hover:bg-[#162C48] text-white
              dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418]
              shadow-xs
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
              transition-colors min-h-[40px]
            "
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
