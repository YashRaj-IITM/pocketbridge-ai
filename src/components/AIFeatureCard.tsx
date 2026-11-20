/**
 * AI feature placeholder card.
 * Clearly communicates "coming soon" without simulating AI.
 */
import { Sparkles, Brain, BookOpen, HelpCircle, Lock } from 'lucide-react';

type AIFeatureCardProps = {
  icon: 'explain' | 'flashcards' | 'quiz';
  title: string;
  description: string;
  detail: string;
};

const ICONS = {
  explain: <Brain size={20} className="text-violet-500" />,
  flashcards: <BookOpen size={20} className="text-blue-500" />,
  quiz: <HelpCircle size={20} className="text-emerald-500" />,
};

export function AIFeatureCard({ icon, title, description, detail }: AIFeatureCardProps) {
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
