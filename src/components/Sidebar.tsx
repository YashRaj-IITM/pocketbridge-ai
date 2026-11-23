/**
 * Sidebar navigation component.
 */
import {
  BookOpen,
  Search,
  FolderOpen,
  Settings,
  Wifi,
  WifiOff,
  GraduationCap,
  Brain,
  HelpCircle,
} from 'lucide-react';
import type { View } from '../types';

type SidebarProps = {
  view: View;
  onNavigate: (v: View) => void;
  noteCount: number;
  isOnline: boolean;
  onSelectAITool?: (toolId: string) => void;
};

type NavItem = {
  id: View;
  label: string;
  icon: React.ReactNode;
};

const NAV: NavItem[] = [
  { id: 'notes', label: 'My Notes', icon: <BookOpen size={18} /> },
  { id: 'subjects', label: 'Subjects', icon: <FolderOpen size={18} /> },
  { id: 'search', label: 'Search', icon: <Search size={18} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={18} /> },
];

export function Sidebar({
  view,
  onNavigate,
  noteCount,
  isOnline,
  onSelectAITool,
}: SidebarProps) {
  return (
    <aside
      className="
        hidden md:flex flex-col
        w-60 shrink-0
        bg-white dark:bg-gray-900
        border-r border-gray-200 dark:border-gray-800
        h-screen sticky top-0
      "
      aria-label="Main navigation"
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-100 dark:border-gray-800">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shrink-0 shadow-xs border border-indigo-400/25">
          <GraduationCap size={16} className="text-white" />
        </div>
        <div>
          <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm tracking-tight block">
            PocketBridge
          </span>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tracking-wide block">
            AI · Study Companion
          </span>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {NAV.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={view === item.id ? 'page' : undefined}
            className={`
              w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
              transition-all duration-150 min-h-[42px]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
              ${
                view === item.id
                  ? 'bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-gray-800 hover:text-slate-900 dark:hover:text-slate-100'
              }
            `}
          >
            <span className="shrink-0">{item.icon}</span>
            {item.label}
            {item.id === 'notes' && noteCount > 0 && (
              <span className="ml-auto text-xs bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-slate-400 font-semibold rounded-full px-2 py-0.5 border border-slate-200/60 dark:border-gray-700/60">
                {noteCount}
              </span>
            )}
          </button>
        ))}

        {/* AI Divider */}
        <div className="pt-5 pb-2 px-3">
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            AI Tools
          </span>
        </div>

        {/* AI features */}
        {[
          {
            id: 'ai-card-explain',
            label: 'Explain',
            desc: 'Concept explanations',
            icon: <Brain size={16} className="shrink-0 text-violet-500" />,
          },
          {
            id: 'ai-card-flashcards',
            label: 'Flashcards',
            desc: 'Smart review cards',
            icon: <BookOpen size={16} className="shrink-0 text-blue-500" />,
          },
          {
            id: 'ai-card-quiz',
            label: 'Quiz Me',
            desc: 'Adaptive quizzes',
            icon: <HelpCircle size={16} className="shrink-0 text-emerald-500" />,
          },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onSelectAITool?.(f.id)}
            title={`Jump to ${f.label} in Notes`}
            className="
              w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm
              text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-gray-800
              hover:text-slate-900 dark:hover:text-slate-100
              transition-colors text-left min-h-[38px]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
            "
          >
            {f.icon}
            <span className="font-medium text-xs sm:text-sm">{f.label}</span>
          </button>
        ))}
      </nav>

      {/* Online indicator */}
      <div className="px-5 py-4 border-t border-slate-100 dark:border-gray-800">
        <div className="flex items-center gap-2 text-xs">
          {isOnline ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <Wifi size={13} className="text-emerald-500" />
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">Online</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <WifiOff size={13} className="text-amber-500" />
              <span className="text-amber-700 dark:text-amber-400 font-medium">Offline · Local storage</span>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
