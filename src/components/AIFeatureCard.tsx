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
import { Sparkles, Brain, BookOpen, HelpCircle, Lock, Cpu, Cloud, Loader2 } from 'lucide-react';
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
};

const ICONS = {
  explain: <Brain size={20} className="text-violet-500" />,
  flashcards: <BookOpen size={20} className="text-blue-500" />,
  quiz: <HelpCircle size={20} className="text-emerald-500" />,
};

function InferenceBadge({ source }: { source: InferenceSource }) {
  if (source === 'on-device') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
        <Cpu size={10} aria-hidden="true" />
        On-device
      </span>
    );
  }
  if (source === 'cloud') {
    return (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
        <Cloud size={10} aria-hidden="true" />
        Cloud AI
      </span>
    );
  }
  // null = still checking which path will run
  return (
    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
      <Loader2 size={10} className="animate-spin" aria-hidden="true" />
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
        <InferenceBadge source={inferenceSource ?? null} />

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

        <button
          type="button"
          onClick={action.onClick}
          disabled={action.disabled}
          title={action.disabled ? action.disabledReason : undefined}
          className="
            mt-auto w-full flex items-center justify-center gap-2
            px-3 py-2 rounded-lg text-sm font-medium
            bg-violet-600 hover:bg-violet-700 text-white
            disabled:bg-gray-100 dark:disabled:bg-gray-800
            disabled:text-gray-400 dark:disabled:text-gray-600
            disabled:cursor-not-allowed
            focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900
            transition-colors
          "
        >
          <Sparkles size={13} aria-hidden="true" />
          {action.label}
        </button>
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
