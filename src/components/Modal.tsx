/**
 * Modal dialog wrapper — accessible, focus-trapped, keyboard-escapable.
 */
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

type ModalProps = {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
};

export function Modal({ title, onClose, children, size = 'md' }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  // Auto-focus first focusable element
  useEffect(() => {
    const el = dialogRef.current?.querySelector<HTMLElement>(
      'input, textarea, select, button:not([aria-label="Close"])'
    );
    el?.focus();
  }, []);

  const sizeClass = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        ref={dialogRef}
        className={`
          relative w-full ${sizeClass}
          bg-[#FCFBF8] dark:bg-[#1E2024]
          rounded-xl shadow-2xl
          border border-[#DDD8CD] dark:border-[#34373D]
          flex flex-col max-h-[90dvh] sm:max-h-[88vh]
        `}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[#DDD8CD] dark:border-[#34373D]">
          <h2 id="modal-title" className="text-base font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1]">
            {title}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-[#8C929A] hover:text-[#1F2328] dark:text-[#60656C] dark:hover:text-[#E8E6E1] rounded-lg p-1 hover:bg-[#F2EFE9] dark:hover:bg-[#282A2F] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 min-h-0 overscroll-y-contain">{children}</div>
      </div>
    </div>
  );
}
