/**
 * Quick-access theme toggle popover for PocketBridge AI.
 * Displays a compact icon button (Sun/Moon/Monitor) in the top header.
 * On click/tap, opens a compact popover menu to select Light, Dark, or System.
 */
import { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import type { ThemePreference } from '../types';

export function ThemeTogglePopover() {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  // Keyboard accessibility: Escape closes and refocuses trigger
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    }
  }

  const options: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  const CurrentIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <div ref={containerRef} className="relative inline-block" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Change appearance"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls="theme-quick-menu"
        data-testid="theme-quick-toggle"
        className="
          p-2 rounded-lg transition-colors
          text-[#5B6068] dark:text-[#A3A7AE]
          hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
          hover:text-[#1F2328] dark:hover:text-[#E8E6E1]
          focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
        "
        title="Change appearance"
      >
        <CurrentIcon size={18} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          id="theme-quick-menu"
          role="menu"
          aria-label="Appearance options"
          className="
            absolute right-0 top-full mt-1.5 w-36 py-1.5 rounded-xl z-50
            bg-[#FCFBF8] dark:bg-[#1E2024]
            border border-[#DDD8CD] dark:border-[#34373D]
            shadow-lg backdrop-blur-sm
          "
        >
          {options.map((opt) => {
            const isSelected = theme === opt.value;
            const OptIcon = opt.icon;
            return (
              <button
                key={opt.value}
                role="menuitem"
                type="button"
                onClick={() => {
                  setTheme(opt.value);
                  setIsOpen(false);
                  triggerRef.current?.focus();
                }}
                className={`
                  w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium transition-colors
                  ${
                    isSelected
                      ? 'bg-[#F2EFE9] dark:bg-[#282A2F] text-[#1F2328] dark:text-[#E8E6E1] font-semibold'
                      : 'text-[#5B6068] dark:text-[#A3A7AE] hover:bg-[#F7F5F0] dark:hover:bg-[#25282D] hover:text-[#1F2328] dark:hover:text-[#E8E6E1]'
                  }
                `}
                data-theme-option={opt.value}
              >
                <OptIcon
                  size={14}
                  className={isSelected ? 'text-[#1F3A5F] dark:text-[#8FB0E0]' : ''}
                  aria-hidden="true"
                />
                <span className="flex-1 text-left">{opt.label}</span>
                {isSelected && (
                  <Check
                    size={13}
                    className="text-[#1F3A5F] dark:text-[#8FB0E0] shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
