/**
 * Mobile bottom navigation bar.
 */
import { BookOpen, FolderOpen, Search, Settings } from 'lucide-react';
import type { View } from '../types';

type MobileNavProps = {
  view: View;
  onNavigate: (v: View) => void;
};

const NAV: Array<{ id: View; label: string; icon: React.ReactNode }> = [
  { id: 'notes', label: 'Notes', icon: <BookOpen size={20} /> },
  { id: 'subjects', label: 'Subjects', icon: <FolderOpen size={20} /> },
  { id: 'search', label: 'Search', icon: <Search size={20} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={20} /> },
];

export function MobileNav({ view, onNavigate }: MobileNavProps) {
  return (
    <nav
      className="
        md:hidden fixed bottom-0 inset-x-0 z-40
        bg-white/95 dark:bg-gray-900/95 backdrop-blur-md
        border-t border-slate-200/90 dark:border-gray-800
        flex items-stretch
        safe-area-pb shadow-lg
      "
      aria-label="Mobile navigation"
    >
      {NAV.map((item) => {
        const isActive = view === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`
              flex-1 flex flex-col items-center justify-center gap-1 py-2.5 min-h-[52px] text-xs
              transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
              ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 font-medium hover:text-slate-900 dark:hover:text-slate-200'
              }
            `}
          >
            <span className="shrink-0">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
