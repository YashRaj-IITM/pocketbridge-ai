/**
 * Error / info toast notification.
 */
import { X, AlertTriangle } from 'lucide-react';

type ErrorBannerProps = {
  message: string;
  onDismiss: () => void;
};

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="
        mx-4 mt-3 flex items-start gap-3
        bg-red-50 dark:bg-red-950/40
        border border-red-200 dark:border-red-800
        text-red-800 dark:text-red-300
        rounded-lg px-4 py-3 text-sm
      "
    >
      <AlertTriangle size={16} className="shrink-0 mt-0.5" />
      <span className="flex-1">{message}</span>
      <button
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="shrink-0 text-red-500 hover:text-red-700 dark:hover:text-red-200"
      >
        <X size={16} />
      </button>
    </div>
  );
}
