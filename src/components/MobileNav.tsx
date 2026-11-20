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
        bg-white dark:bg-gray-900
        border-t border-gray-200 dark:border-gray-800
        flex items-stretch
        safe-area-pb
      "
      aria-label="Mobile navigation"
    >
      {NAV.map((item) => (
        <button
          key={item.id}
          onClick={() => onNavigate(item.id)}
          aria-current={view === item.id ? 'page' : undefined}
          className={`
            flex-1 flex flex-col items-center justify-center gap-1 py-3 text-xs font-medium
            transition-colors duration-150
            ${
              view === item.id
                ? 'text-violet-600 dark:text-violet-400'
                : 'text-gray-500 dark:text-gray-500'
            }
          `}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </nav>
  );
}
