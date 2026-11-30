/**
 * Full-text search view.
 */
import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { NoteEditor } from '../components/NoteEditor';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { ThemeTogglePopover } from '../components/ThemeTogglePopover';
import { useSearch } from '../hooks/useSearch';
import type { Note, Subject } from '../types';

type SearchViewProps = {
  notes: Note[];
  subjects: Subject[];
  onUpdateNote: (id: string, changes: Partial<Pick<Note, 'title' | 'content' | 'subjectId' | 'tags' | 'isPinned'>>) => void;
  onDeleteNote: (id: string) => void;
  onTogglePin: (id: string) => void;
};

export function SearchView({
  notes,
  subjects,
  onUpdateNote,
  onDeleteNote,
  onTogglePin,
}: SearchViewProps) {
  const [query, setQuery] = useState('');
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);

  const results = useSearch(notes, query);

  function subjectOf(note: Note) {
    return subjects.find((s) => s.id === note.subjectId);
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Search header */}
      <header className="shrink-0 z-10 bg-[#F7F5F0] dark:bg-[#16171A] border-b border-[#DDD8CD] dark:border-[#34373D] px-6 py-4">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1]">Search</h1>
          <ThemeTogglePopover />
        </div>
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C929A] dark:text-[#60656C] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, content and tags…"
            autoFocus
            aria-label="Search notes"
            className="
              w-full pl-9 pr-9 py-2.5 rounded-lg border text-sm
              bg-[#FCFBF8] dark:bg-[#1E2024] text-[#1F2328] dark:text-[#E8E6E1]
              placeholder-[#8C929A] dark:placeholder-[#60656C]
              border-[#DDD8CD] dark:border-[#34373D]
              focus:outline-none focus:ring-2 focus:ring-[#1F3A5F] dark:focus:ring-[#8FB0E0] focus:border-transparent
            "
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C929A] hover:text-[#1F2328] dark:hover:text-[#E8E6E1]"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-4 sm:p-6 pb-6 sm:pb-8">
        {!query ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#F2EFE9] dark:bg-[#282A2F] flex items-center justify-center mb-4">
              <Search size={28} className="text-[#8C929A] dark:text-[#60656C]" />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base mb-1">Search your notes</h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9BA1A6] max-w-xs">
              Type above to search across all your notes, content and tags instantly.
            </p>
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#F2EFE9] dark:bg-[#282A2F] flex items-center justify-center mb-4">
              <Search size={28} className="text-[#8C929A] dark:text-[#60656C]" />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base mb-1">No results found</h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9BA1A6] max-w-xs">
              No notes matched "<strong>{query}</strong>". Try a different keyword.
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs text-[#6B7280] dark:text-[#9BA1A6] mb-4">
              {results.length} {results.length === 1 ? 'result' : 'results'} for "<strong className="text-[#1F2328] dark:text-[#E8E6E1]">{query}</strong>"
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {results.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  subject={subjectOf(note)}
                  onEdit={() => setEditingNote(note)}
                  onDelete={() => setDeletingNote(note)}
                  onTogglePin={() => onTogglePin(note.id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {editingNote && (
        <NoteEditor
          note={editingNote}
          subjects={subjects}
          onSave={(data) => onUpdateNote(editingNote.id, data)}
          onClose={() => setEditingNote(null)}
        />
      )}
      {deletingNote && (
        <ConfirmDelete
          title={deletingNote.title}
          onConfirm={() => onDeleteNote(deletingNote.id)}
          onClose={() => setDeletingNote(null)}
        />
      )}
    </div>
  );
}
