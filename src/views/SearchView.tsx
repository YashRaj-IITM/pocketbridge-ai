/**
 * Full-text search view.
 */
import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { NoteEditor } from '../components/NoteEditor';
import { ConfirmDelete } from '../components/ConfirmDelete';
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
    <div className="flex-1 overflow-y-auto">
      {/* Search header */}
      <div className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 px-6 py-4">
        <h1 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Search</h1>
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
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
              bg-white dark:bg-gray-800 text-gray-900 dark:text-white
              placeholder-gray-400 dark:placeholder-gray-600
              border-gray-300 dark:border-gray-700
              focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent
            "
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="p-6">
        {!query ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
              <Search size={28} className="text-gray-400" />
            </div>
            <h2 className="font-semibold text-gray-700 dark:text-gray-300 text-base mb-1">Search your notes</h2>
            <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs">
              Type above to search across all your notes, content and tags instantly.
            </p>
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
              <Search size={28} className="text-gray-400" />
            </div>
            <h2 className="font-semibold text-gray-700 dark:text-gray-300 text-base mb-1">No results found</h2>
            <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs">
              No notes matched "<strong>{query}</strong>". Try a different keyword.
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mb-4">
              {results.length} {results.length === 1 ? 'result' : 'results'} for "<strong className="text-gray-600 dark:text-gray-300">{query}</strong>"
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
