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
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800">
        <Cpu size={11} aria-hidden="true" />
        {isSaved ? 'Saved · On-device' : 'On-device'}
      </span>
    );
  }
  if (source === 'cloud') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800">
        <Cloud size={11} aria-hidden="true" />
        {isSaved ? 'Saved · Cloud AI' : 'Cloud AI'}
      </span>
    );
  }
  if (isSaved) {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800">
        <Sparkles size={11} aria-hidden="true" />
        Saved
      </span>
    );
  }
  // null = idle or still checking which path will run
  return (
    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
      <Sparkles size={11} aria-hidden="true" />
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
          relative flex flex-col gap-3 p-5 rounded-xl border
          border-gray-200 dark:border-gray-700
          bg-white dark:bg-gray-900
          focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent
          transition-all
        "
      >
        <InferenceBadge source={inferenceSource ?? null} isSaved={isSaved} />

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center">
            {ICONS[icon]}
          </div>
          <div>
            <h3 className="font-semibold text-sm text-gray-900 dark:text-white">{title}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">{description}</p>
          </div>
        </div>

        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{detail}</p>

        {children}

        {savedStatusText && (
          <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-3 py-2 flex items-center justify-between tabular-nums">
            <span>{savedStatusText}</span>
          </div>
        )}

        <div className="mt-auto space-y-2">
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              disabled={secondaryAction.disabled}
              title={secondaryAction.disabled ? secondaryAction.disabledReason : undefined}
              className="
                w-full flex items-center justify-center gap-2
                px-3 py-2.5 rounded-lg text-sm font-semibold
                border border-amber-300 dark:border-amber-700
                bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60
                text-amber-900 dark:text-amber-200
                disabled:opacity-50 disabled:cursor-not-allowed
                focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500
                min-h-[44px] transition-colors
              "
            >
              <BookOpen size={14} aria-hidden="true" />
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
              px-3 py-2.5 rounded-lg text-sm font-semibold
              bg-violet-600 hover:bg-violet-700 text-white
              disabled:bg-gray-100 dark:disabled:bg-gray-800
              disabled:text-gray-400 dark:disabled:text-gray-600
              disabled:cursor-not-allowed
              focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900
              min-h-[44px] transition-colors
            "
          >
            <Sparkles size={14} aria-hidden="true" />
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
