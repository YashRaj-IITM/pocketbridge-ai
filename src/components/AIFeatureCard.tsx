/**
 * AI feature card — Ink on Paper refined academic styling.
 *
 * Without an `action` it is a disabled "coming soon" placeholder and never
 * simulates AI. With an `action` it becomes a live card with an enabled button.
 *
 * The `inferenceSource` prop displays the verified provenance badge that
 * reflects which inference path actually ran.
 */
import type { ReactNode } from 'react';
import { BookOpen, Layers, ClipboardCheck, RotateCcw, Cpu, Cloud, Check } from 'lucide-react';
import type { InferenceSource } from '../hooks/useExplainNote';

type AIFeatureCardAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Shown as the tooltip while the action is disabled. */
  disabledReason?: string;
};

type AIFeatureCardProps = {
  /** Optional HTML id for navigation anchors / focus targets. */
  id?: string;
  icon: 'explain' | 'flashcards' | 'quiz';
  title: string;
  description: string;
  detail: string;
  /** Makes the card live. Omit for a coming-soon placeholder. */
  action?: AIFeatureCardAction;
  /** Extra controls (for example a note picker) shown above the button. */
  children?: ReactNode;
  /**
   * Which inference path is active. When present and the card is live:
   *  - null / undefined → shows static "Hybrid AI" badge (checking)
   *  - 'on-device'      → Gemini Nano badge
   *  - 'cloud'          → Cloud AI badge
   */
  inferenceSource?: InferenceSource;
  /** Whether study material is saved for this feature */
  isSaved?: boolean;
  /** Optional secondary action button (e.g. "Review Mistakes") */
  secondaryAction?: AIFeatureCardAction;
  /** Optional status text / meta (e.g. "Last score: 3/5 · 2 mistakes") */
  savedStatusText?: string;
};

const ICONS = {
  explain: <BookOpen size={20} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />,
  flashcards: <Layers size={20} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />,
  quiz: <ClipboardCheck size={20} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />,
};

function InferenceBadge({ source, isSaved }: { source: InferenceSource; isSaved?: boolean }) {
  if (source === 'on-device') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200/80 dark:border-teal-800/80 shadow-2xs font-mono">
        <Cpu size={12} aria-hidden="true" />
        {isSaved ? 'Saved in browser · On-device' : 'On-device · Gemini Nano'}
      </span>
    );
  }
  if (source === 'cloud') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shadow-2xs font-mono">
        <Cloud size={12} aria-hidden="true" />
        {isSaved ? 'Saved in browser · Cloud AI' : 'Cloud AI · Gemini'}
      </span>
    );
  }
  if (isSaved) {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs">
        <Check size={12} aria-hidden="true" />
        Saved in this browser
      </span>
    );
  }
  // null = idle or checking path
  return (
    <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F0EDE5] dark:bg-[#25282D] text-[#5B6068] dark:text-[#A3A7AE] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs font-mono">
      <Cpu size={12} aria-hidden="true" />
      Hybrid AI
    </span>
  );
}

export function AIFeatureCard({
  id,
  icon,
  title,
  description,
  detail,
  action,
  children,
  inferenceSource,
  isSaved,
  secondaryAction,
  savedStatusText,
}: AIFeatureCardProps) {
  if (action) {
    return (
      <div
        id={id}
        tabIndex={id ? -1 : undefined}
        className="
          relative flex flex-col gap-3.5 p-5 sm:p-6 rounded-xl border
          border-[#DDD8CD] dark:border-[#34373D]
          bg-[#FCFBF8] dark:bg-[#1E2024]
          shadow-xs hover:border-slate-400 dark:hover:border-slate-500
          focus:outline-none focus:ring-2 focus:ring-[#2F5D9E]/30 focus:border-[#2F5D9E]
          transition-all
        "
      >
        <InferenceBadge source={inferenceSource ?? null} isSaved={isSaved} />

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#F0EDE5] dark:bg-[#25282D] border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center shrink-0">
            {ICONS[icon]}
          </div>
          <div className="min-w-0 pr-16 sm:pr-24">
            <h3 className="font-serif font-semibold text-sm sm:text-base text-[#1F2328] dark:text-[#E8E6E1] truncate">{title}</h3>
            <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] truncate">{description}</p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#5B6068] dark:text-[#A3A7AE] leading-relaxed">{detail}</p>

        {children}

        {savedStatusText && (
          <div className="text-xs font-medium text-emerald-900 dark:text-emerald-200 bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800/80 rounded-lg px-3.5 py-2.5 flex items-center justify-between tabular-nums shadow-2xs font-mono">
            <span>{savedStatusText}</span>
          </div>
        )}

        <div className="mt-auto pt-1 space-y-2.5">
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              disabled={secondaryAction.disabled}
              title={secondaryAction.disabled ? secondaryAction.disabledReason : undefined}
              className="
                w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold
                border border-amber-400 dark:border-amber-700
                bg-amber-50/80 dark:bg-amber-950/40
                text-amber-900 dark:text-amber-200
                hover:bg-amber-100 dark:hover:bg-amber-900/60
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-colors min-h-[44px]
                focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500
              "
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>{secondaryAction.label}</span>
            </button>
          )}

          <button
            type="button"
            onClick={action.onClick}
            disabled={action.disabled}
            title={action.disabled ? action.disabledReason : undefined}
            className="
              w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold
              bg-[#1F3A5F] hover:bg-[#162C48] text-white
              dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418]
              disabled:bg-[#F0EDE5] dark:disabled:bg-[#25282D]
              disabled:text-[#5B6068] dark:disabled:text-[#A3A7AE]
              disabled:cursor-not-allowed
              transition-colors shadow-xs min-h-[44px]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
            "
          >
            <span>{action.label}</span>
          </button>
        </div>
      </div>
    );
  }

  // Disabled "coming soon" card
  return (
    <div
      id={id}
      tabIndex={id ? -1 : undefined}
      className="
        relative flex flex-col gap-3.5 p-5 sm:p-6 rounded-xl border
        border-[#DDD8CD] dark:border-[#34373D]
        bg-[#F0EDE5]/40 dark:bg-[#1E2024]/60
        opacity-75 focus:outline-none
      "
    >
      <span className="absolute top-3 right-3 text-xs bg-[#F0EDE5] dark:bg-[#25282D] text-[#5B6068] dark:text-[#A3A7AE] font-medium px-2 py-0.5 rounded-full border border-[#DDD8CD] dark:border-[#34373D]">
        Coming soon
      </span>

      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#F0EDE5] dark:bg-[#25282D] border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center shrink-0">
          {ICONS[icon]}
        </div>
        <div>
          <h3 className="font-serif font-semibold text-sm sm:text-base text-[#1F2328] dark:text-[#E8E6E1]">{title}</h3>
          <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">{description}</p>
        </div>
      </div>

      <p className="text-xs sm:text-sm text-[#5B6068] dark:text-[#A3A7AE] leading-relaxed">{detail}</p>

      {children}

      <div className="mt-auto pt-1">
        <button
          type="button"
          disabled
          className="
            w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium
            bg-[#F0EDE5] dark:bg-[#25282D] text-[#5B6068] dark:text-[#A3A7AE]
            border border-[#DDD8CD] dark:border-[#34373D] cursor-not-allowed min-h-[44px]
          "
        >
          <span>Coming soon</span>
        </button>
      </div>
    </div>
  );
}
