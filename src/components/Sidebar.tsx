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
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-gray-100 dark:border-gray-800">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shrink-0">
          <GraduationCap size={16} className="text-white" />
        </div>
        <div>
          <span className="font-semibold text-gray-900 dark:text-white text-sm leading-tight block">
            PocketBridge
          </span>
          <span className="text-xs text-gray-400 dark:text-gray-500 leading-tight block">AI</span>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 py-3 px-3 space-y-0.5 overflow-y-auto">
        {NAV.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={view === item.id ? 'page' : undefined}
            className={`
              w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
              transition-colors duration-150
              ${
                view === item.id
                  ? 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-200'
              }
            `}
          >
            <span className="shrink-0">{item.icon}</span>
            {item.label}
            {item.id === 'notes' && noteCount > 0 && (
              <span className="ml-auto text-xs bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded-full px-2 py-0.5">
                {noteCount}
              </span>
            )}
          </button>
        ))}

        {/* AI Divider */}
        <div className="pt-4 pb-2 px-3">
          <span className="text-xs font-medium text-gray-400 dark:text-gray-600 uppercase tracking-wider">
            AI Features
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
              w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
              text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800
              hover:text-gray-900 dark:hover:text-gray-200
              transition-colors text-left
            "
          >
            {f.icon}
            <span className="font-medium">{f.label}</span>
          </button>
        ))}
      </nav>

      {/* Online indicator */}
      <div className="px-5 py-4 border-t border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2 text-xs">
          {isOnline ? (
            <>
              <Wifi size={13} className="text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Online</span>
            </>
          ) : (
            <>
              <WifiOff size={13} className="text-amber-500" />
              <span className="text-amber-600 dark:text-amber-400">Offline — notes saved locally</span>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
