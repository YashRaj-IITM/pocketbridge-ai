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
        bg-[#FCFBF8]/95 dark:bg-[#1E2024]/95 backdrop-blur-md
        border-t border-[#DDD8CD] dark:border-[#34373D]
        flex items-stretch
        safe-area-pb shadow-sm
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
              transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
              ${
                isActive
                  ? 'text-[#1F3A5F] dark:text-[#8FB0E0] font-semibold'
                  : 'text-[#5B6068] dark:text-[#A3A7AE] font-medium hover:text-[#1F2328] dark:hover:text-[#E8E6E1]'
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
