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
  Layers,
  ClipboardCheck,
  Lightbulb,
} from 'lucide-react';
import type { View } from '../types';
import type { StudyToolType } from '../lib/sidebarStudyTools';

type SidebarProps = {
  view: View;
  onNavigate: (v: View) => void;
  noteCount: number;
  isOnline: boolean;
  onSelectAITool?: (toolType: StudyToolType) => void;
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
        bg-[#FCFBF8] dark:bg-[#1E2024]
        border-r border-[#DDD8CD] dark:border-[#34373D]
        h-screen sticky top-0
      "
      aria-label="Main navigation"
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[#DDD8CD] dark:border-[#34373D]">
        <div className="w-8 h-8 rounded-lg bg-[#1F3A5F] dark:bg-[#8FB0E0] text-white dark:text-[#101418] flex items-center justify-center shrink-0 shadow-xs">
          <BookOpen size={16} />
        </div>
        <div>
          <span className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm tracking-tight block">
            PocketBridge
          </span>
          <span className="text-[11px] font-medium text-[#5B6068] dark:text-[#A3A7AE] tracking-wide block">
            Study Workspace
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
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
              ${
                view === item.id
                  ? 'bg-[#E1E6ED] dark:bg-[#283345] text-[#1F3A5F] dark:text-[#8FB0E0] shadow-2xs font-semibold'
                  : 'text-[#5B6068] dark:text-[#A3A7AE] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] hover:text-[#1F2328] dark:hover:text-[#E8E6E1]'
              }
            `}
          >
            <span className="shrink-0">{item.icon}</span>
            {item.label}
            {item.id === 'notes' && noteCount > 0 && (
              <span className="ml-auto text-xs bg-[#F0EDE5] dark:bg-[#25282D] text-[#5B6068] dark:text-[#A3A7AE] font-semibold rounded-full px-2 py-0.5 border border-[#DDD8CD] dark:border-[#34373D]">
                {noteCount}
              </span>
            )}
          </button>
        ))}

        {/* AI Divider */}
        <div className="pt-5 pb-2 px-3">
          <span className="text-xs font-semibold text-[#5B6068] dark:text-[#A3A7AE]">
            Study Tools
          </span>
        </div>

        {/* AI features */}
        {[
          {
            id: 'sidebar-ai-explain',
            toolType: 'explain' as const,
            label: 'Explain',
            desc: 'Concept explanations',
            icon: <Lightbulb size={16} className="shrink-0 text-[#1F3A5F] dark:text-[#8FB0E0]" />,
          },
          {
            id: 'sidebar-ai-flashcards',
            toolType: 'flashcards' as const,
            label: 'Flashcards',
            desc: 'Smart review cards',
            icon: <Layers size={16} className="shrink-0 text-[#1F3A5F] dark:text-[#8FB0E0]" />,
          },
          {
            id: 'sidebar-ai-quiz',
            toolType: 'quiz' as const,
            label: 'Practice Quiz',
            desc: 'Adaptive quizzes',
            icon: <ClipboardCheck size={16} className="shrink-0 text-[#1F3A5F] dark:text-[#8FB0E0]" />,
          },
        ].map((f) => (
          <button
            key={f.id}
            id={f.id}
            type="button"
            onClick={() => onSelectAITool?.(f.toolType)}
            aria-label={`Study tool: ${f.label}`}
            title={`Open ${f.label} for active note`}
            className="
              w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm
              text-[#5B6068] dark:text-[#A3A7AE] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
              hover:text-[#1F2328] dark:hover:text-[#E8E6E1]
              transition-colors text-left min-h-[38px]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
            "
          >
            {f.icon}
            <span className="font-medium text-xs sm:text-sm">{f.label}</span>
          </button>
        ))}
      </nav>

      {/* Online indicator */}
      <div className="px-5 py-4 border-t border-[#DDD8CD] dark:border-[#34373D]">
        <div className="flex items-center gap-2 text-xs">
          {isOnline ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              <Wifi size={13} className="text-emerald-700 dark:text-emerald-400" />
              <span className="text-emerald-800 dark:text-emerald-300 font-medium">Online</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-600" />
              <WifiOff size={13} className="text-amber-700 dark:text-amber-400" />
              <span className="text-amber-800 dark:text-amber-300 font-medium">Offline · Local storage</span>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
