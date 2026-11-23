/**
 * AI feature card.
 *
 * Without an `action` it is a disabled "coming soon" placeholder and never
 * simulates AI. With an `action` it becomes a live card with an enabled button.
 *
 * The `inferenceSource` prop optionally replaces the static "On-device" badge
 * with a live badge that reflects which inference path actually ran.
 */
import type { ReactNode } from 'react';
import { Sparkles, Brain, BookOpen, HelpCircle, Lock, Cpu, Cloud } from 'lucide-react';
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
  explain: <Brain size={20} className="text-violet-500" />,
  flashcards: <BookOpen size={20} className="text-blue-500" />,
  quiz: <HelpCircle size={20} className="text-emerald-500" />,
};

function InferenceBadge({ source, isSaved }: { source: InferenceSource; isSaved?: boolean }) {
  if (source === 'on-device') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800 shadow-2xs">
        <Cpu size={12} aria-hidden="true" />
        {isSaved ? 'Saved in browser · On-device' : 'On-device'}
      </span>
    );
  }
  if (source === 'cloud') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800 shadow-2xs">
        <Cloud size={12} aria-hidden="true" />
        {isSaved ? 'Saved in browser · Cloud AI' : 'Cloud AI'}
      </span>
    );
  }
  if (isSaved) {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 shadow-2xs">
        <Sparkles size={12} aria-hidden="true" />
        Saved in browser
      </span>
    );
  }
  // null = idle or checking path
  return (
    <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-50 dark:bg-gray-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-gray-700 shadow-2xs">
      <Sparkles size={12} aria-hidden="true" />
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
          border-slate-200/90 dark:border-gray-800
          bg-white dark:bg-gray-900
          shadow-xs hover:border-slate-300 dark:hover:border-gray-700
          focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500
          transition-all
        "
      >
        <InferenceBadge source={inferenceSource ?? null} isSaved={isSaved} />

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-gray-800 border border-slate-200/80 dark:border-gray-700 flex items-center justify-center shrink-0">
            {ICONS[icon]}
          </div>
          <div className="min-w-0 pr-16 sm:pr-24">
            <h3 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">{title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{description}</p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{detail}</p>

        {children}

        {savedStatusText && (
          <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-3.5 py-2.5 flex items-center justify-between tabular-nums shadow-2xs">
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
                w-full flex items-center justify-center gap-2
                px-4 py-2.5 rounded-lg text-sm font-semibold
                border border-amber-300 dark:border-amber-700/80
                bg-amber-50/90 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60
                text-amber-900 dark:text-amber-200
                disabled:opacity-50 disabled:cursor-not-allowed
                focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900
                min-h-[44px] transition-colors shadow-2xs
              "
            >
              <BookOpen size={15} aria-hidden="true" />
              {secondaryAction.label}
            </button>
          )}

          <button
            type="button"
            onClick={action.onClick}
            disabled={action.disabled}
            title={action.disabled ? action.disabledReason : undefined}
            className="
              w-full flex items-center justify-center gap-2
              px-4 py-2.5 rounded-lg text-sm font-semibold
              bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs
              disabled:bg-slate-100 dark:disabled:bg-gray-800
              disabled:text-slate-400 dark:disabled:text-gray-600
              disabled:cursor-not-allowed
              focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900
              min-h-[44px] transition-colors
            "
          >
            <Sparkles size={15} aria-hidden="true" />
            {action.label}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="
        relative flex flex-col gap-3 p-5 rounded-xl border
        border-dashed border-gray-200 dark:border-gray-700
        bg-gray-50/50 dark:bg-gray-900/30
        opacity-75
      "
      aria-disabled="true"
    >
      {/* Coming soon badge */}
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
        <Sparkles size={10} />
        Coming soon
      </span>

      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center">
          {ICONS[icon]}
        </div>
        <div>
          <h3 className="font-semibold text-sm text-gray-900 dark:text-white">{title}</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">{description}</p>
        </div>
      </div>

      <p className="text-xs text-gray-400 dark:text-gray-600 leading-relaxed">{detail}</p>

      {children}

      <button
        disabled
        className="
          mt-auto w-full flex items-center justify-center gap-2
          px-3 py-2 rounded-lg text-sm font-medium
          bg-gray-100 dark:bg-gray-800
          text-gray-400 dark:text-gray-600
          cursor-not-allowed
          border border-gray-200 dark:border-gray-700
        "
        aria-disabled="true"
        title="This feature is not yet available"
      >
        <Lock size={13} />
        Not available yet
      </button>
    </div>
  );
}
