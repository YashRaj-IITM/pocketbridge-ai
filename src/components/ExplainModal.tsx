/**
 * Explain modal — shows an AI explanation of one note generated via hybrid
 * inference: on-device Gemini Nano first, cloud Gemini fallback.
 *
 * Dialog semantics: role="dialog", aria-modal, labelled by the note title,
 * Escape closes, Tab is trapped inside, focus moves in on open and returns to
 * the trigger on close.
 */
import { useEffect, useId, useRef, useMemo, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { Lightbulb, X, Loader2, RefreshCw, AlertTriangle, Info, Cpu, Cloud, Check } from 'lucide-react';
import { useExplainNote } from '../hooks/useExplainNote';
import type { ExplainStatus, InferenceSource } from '../hooks/useExplainNote';
import type { Note } from '../types';
import { getStudyMaterialForNote } from '../lib/storage';

type ExplainModalProps = {
  note: Note;
  onClose: () => void;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Explanations for states where the model cannot be used. No download is started. */
const UNAVAILABLE_COPY: Record<
  Extract<ExplainStatus, 'unavailable'>,
  { heading: string; body: string }
> = {
  unavailable: {
    heading: 'AI features unavailable',
    body: 'AI features are currently unavailable. Check your connection or open PocketBridge in Chrome with on-device Gemini Nano enabled.',
  },
};

function SourceLabel({ source, isSaved }: { source: InferenceSource; isSaved?: boolean }) {
  if (source === 'on-device') return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200/80 dark:border-teal-800 shadow-2xs font-mono">
      <Cpu size={12} aria-hidden="true" />
      {isSaved ? 'Saved in browser · On-device' : 'On-device · Gemini Nano'}
    </span>
  );
  if (source === 'cloud') return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shadow-2xs font-mono">
      <Cloud size={12} aria-hidden="true" />
      {isSaved ? 'Saved in browser · Cloud AI' : 'Cloud AI · Gemini'}
    </span>
  );
  if (isSaved) return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs">
      <Check size={12} aria-hidden="true" />
      Saved in this browser
    </span>
  );
  return null;
}

/**
 * Strips conversational preamble ("Sure, here is...", "Certainly! ...") and
 * sign-offs ("Hope this helps!", "Happy studying!") from model output.
 */
function cleanExplanationText(raw: string): string {
  let text = raw.trim();
  // Strip common conversational preambles
  text = text.replace(
    /^(?:sure!?|certainly!?|here (?:is|are)|here's|below is|i'd be happy to explain)[^:\n]*:?\s*\n*/i,
    '',
  );
  // Strip trailing conversational sign-offs
  text = text.replace(
    /\n*\s*(?:hope this helps|let me know if you have any questions|happy studying!?|good luck!?)[^.\n]*\.?$/i,
    '',
  );
  return text.trim();
}

/**
 * Safely parse inline markdown formatting: **bold**, `code`, *italic*.
 * Returns an array of React nodes without using dangerouslySetInnerHTML.
 */
function renderInlineFormatting(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1F2328] dark:text-[#E8E6E1]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded text-xs font-mono bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F3A5F] dark:text-[#8FB0E0] border border-[#DDD8CD] dark:border-[#34373D]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    return token;
  });
}

function renderEditorialExplanation(rawText: string) {
  const text = cleanExplanationText(rawText);
  const paragraphs = text.split(/\n\s*\n/);
  return (
    <div className="space-y-4 max-w-[68ch] text-[#1F2328] dark:text-[#E8E6E1] text-sm sm:text-base leading-relaxed">
      {paragraphs.map((p, pIdx) => {
        const trimmed = p.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          const headingText = trimmed.replace(/^#+\s*/, '');
          return (
            <h4
              key={pIdx}
              className="font-serif text-sm sm:text-base font-semibold text-[#1F2328] dark:text-[#E8E6E1] pt-3 border-b border-[#DDD8CD] dark:border-[#34373D] pb-1"
            >
              {renderInlineFormatting(headingText)}
            </h4>
          );
        }

        const lines = trimmed.split('\n');
        const isBulletList = lines.length > 1 && lines.every((l) => /^\s*[-*•]\s+/.test(l));
        const isNumberedList = lines.length > 1 && lines.every((l) => /^\s*\d+\.\s+/.test(l));

        if (isBulletList) {
          return (
            <ul key={pIdx} className="space-y-1.5 my-2 pl-4 list-disc list-outside marker:text-[#1F3A5F] dark:marker:text-[#8FB0E0]">
              {lines.map((l, lIdx) => (
                <li key={lIdx} className="pl-1">
                  {renderInlineFormatting(l.replace(/^\s*[-*•]\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        if (isNumberedList) {
          return (
            <ol key={pIdx} className="space-y-1.5 my-2 pl-4 list-decimal list-outside marker:text-[#1F3A5F] dark:marker:text-[#8FB0E0] font-normal">
              {lines.map((l, lIdx) => (
                <li key={lIdx} className="pl-1">
                  {renderInlineFormatting(l.replace(/^\s*\d+\.\s+/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={pIdx} className="break-words">
            {renderInlineFormatting(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export function ExplainModal({ note, onClose }: ExplainModalProps) {
  const initialSaved = useMemo(() => {
    return getStudyMaterialForNote(note.id)?.explanation ?? null;
  }, [note.id]);

  const { state, isBusy, regenerate, isFromSaved } = useExplainNote(note, initialSaved);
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
  const isUnavailableState = status === 'unavailable';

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
          w-full max-w-2xl max-h-[90dvh] sm:max-h-[88vh] flex flex-col rounded-xl sm:rounded-2xl border shadow-lg
          bg-[#FCFBF8] dark:bg-[#1E2024]
          border-[#DDD8CD] dark:border-[#34373D]
          focus:outline-none
        "
      >
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-[#DDD8CD] dark:border-[#34373D]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-[#F0EDE5] dark:bg-[#25282D] border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Lightbulb size={20} className="text-[#1F3A5F] dark:text-[#8FB0E0]" aria-hidden="true" />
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
                  {isFromSaved ? 'Saved in this browser' : 'AI Explanation'}
                </span>
                <SourceLabel source={state.source} isSaved={isFromSaved} />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explanation"
            className="p-2 -m-1 rounded-lg text-[#5B6068] dark:text-[#A3A7AE] hover:text-[#1F2328] dark:hover:text-[#E8E6E1] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8] transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div id={bodyId} className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-5 sm:px-6 py-5 sm:py-6">
          {(status === 'checking' || status === 'generating') && (
            <div role="status" className="flex flex-col items-center gap-3 py-12 justify-center text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-3">
                <Loader2 size={20} className="animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {status === 'checking'
                    ? 'Checking AI availability…'
                    : 'Generating explanation…'}
                </span>
              </div>
              {status === 'generating' && isProlongedWait && (
                <p className="text-xs text-slate-500 dark:text-slate-400 animate-fadeIn text-center">
                  Still working — this may take a little longer.
                </p>
              )}
            </div>
          )}

          {status === 'success' && state.explanation !== null && (
            <div role="status">
              {renderEditorialExplanation(state.explanation)}

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-gray-800/80 flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                <Info size={14} className="shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                <p>
                  AI can make mistakes — check anything important against your note.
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
        <div className="flex items-center justify-end gap-2.5 px-5 sm:px-6 py-3.5 sm:py-4 border-t border-[#DDD8CD] dark:border-[#34373D]">
          {!isBusy && (
            <button
              type="button"
              onClick={regenerate}
              disabled={isBusy}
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
            {isBusy ? 'Cancel' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
