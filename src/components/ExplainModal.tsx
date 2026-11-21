/**
 * Explain modal — shows an AI explanation of one note generated via hybrid
 * inference: on-device Gemini Nano first, cloud Gemini fallback.
 *
 * Dialog semantics: role="dialog", aria-modal, labelled by the note title,
 * Escape closes, Tab is trapped inside, focus moves in on open and returns to
 * the trigger on close.
 */
import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { Brain, X, Loader2, RefreshCw, AlertTriangle, Info, Cpu, Cloud } from 'lucide-react';
import { useExplainNote } from '../hooks/useExplainNote';
import type { ExplainStatus, InferenceSource } from '../hooks/useExplainNote';
import type { Note } from '../types';

type ExplainModalProps = {
  note: Note;
  onClose: () => void;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Explanations for states where the model cannot be used. No download is started. */
const UNAVAILABLE_COPY: Record<
  Extract<ExplainStatus, 'api-not-supported' | 'downloadable' | 'downloading' | 'unavailable'>,
  { heading: string; body: string }
> = {
  'api-not-supported': {
    heading: "On-device AI and cloud AI are both unavailable",
    body: "Chrome's LanguageModel API wasn't found and no Firebase credentials are configured. Enable the Prompt API flag in Chrome or add Firebase config to .env.local to use cloud AI.",
  },
  downloadable: {
    heading: 'The on-device model is not downloaded yet',
    body: "Chrome supports the model but hasn't downloaded it. PocketBridge never starts a download on its own. Once the model is installed in Chrome, use Try again.",
  },
  downloading: {
    heading: 'The on-device model is still downloading',
    body: 'Chrome is downloading the model right now. Wait for it to finish, then use Try again.',
  },
  unavailable: {
    heading: 'On-device AI is unavailable on this device',
    body: "Chrome reports that the model can't run here because of hardware, storage, policy or version limits.",
  },
};

function SourceLabel({ source }: { source: InferenceSource }) {
  if (source === 'on-device') return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400">
      <Cpu size={11} aria-hidden="true" /> On-device (Gemini Nano)
    </span>
  );
  if (source === 'cloud') return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400">
      <Cloud size={11} aria-hidden="true" /> Cloud AI (Gemini 2.0 Flash)
    </span>
  );
  return null;
}

export function ExplainModal({ note, onClose }: ExplainModalProps) {
  const { state, isBusy, regenerate } = useExplainNote(note);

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

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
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

  const { status } = state;
  const isUnavailableState =
    status === 'api-not-supported' ||
    status === 'downloadable' ||
    status === 'downloading' ||
    status === 'unavailable';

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
          w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl border shadow-xl
          bg-white dark:bg-gray-900
          border-gray-200 dark:border-gray-800
          focus:outline-none
        "
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-lg bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 flex items-center justify-center">
              <Brain size={18} className="text-violet-500" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-semibold text-base text-gray-900 dark:text-white leading-snug break-words"
              >
                {note.title}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                AI explanation — hybrid inference
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explanation"
            className="p-2 -m-1 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div id={bodyId} className="flex-1 overflow-y-auto px-6 py-5">
          {(status === 'checking' || status === 'generating') && (
            <div role="status" className="flex items-center gap-3 py-8 justify-center text-sm text-gray-600 dark:text-gray-300">
              <Loader2 size={18} className="animate-spin text-violet-500" aria-hidden="true" />
              {status === 'checking'
                ? 'Checking AI availability…'
                : 'Generating explanation…'}
            </div>
          )}

          {status === 'success' && state.explanation !== null && (
            <div role="status">
              <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-800 dark:text-gray-200">
                {state.explanation}
              </div>
              <div className="mt-4 flex items-center gap-2 flex-wrap">
                <SourceLabel source={state.source} />
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  AI can make mistakes — check anything important against your note.
                </p>
              </div>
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
                  Couldn't generate an explanation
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
              onClick={regenerate}
              disabled={isBusy}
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
