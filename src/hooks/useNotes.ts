/**
 * Central note management hook.
 * All note state flows through here; components never touch storage directly.
 */
import { useState, useCallback, useEffect } from 'react';
import type { Note } from '../types';
import { getNotes, saveNotes, generateId } from '../lib/storage';

export type NoteError = string | null;

function loadNotes(): { notes: Note[]; error: NoteError } {
  const result = getNotes();
  if (result.ok) return { notes: result.data, error: null };
  return { notes: [], error: result.error };
}

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>(() => loadNotes().notes);
  const [error, setError] = useState<NoteError>(() => loadNotes().error);
  const [isLoading] = useState(false);

  // No initial useEffect needed — state initialized lazily from storage above.
  // This hook is intentionally simple; leave the empty-array effect placeholder
  // for future remote sync integration (e.g. Firebase Firestore listener).
  useEffect(() => {
    // Reserved: attach Firebase / remote sync listener here in the next phase.
  }, []);

  // ── Persist helper ──────────────────────────────────────────────────────

  const persist = useCallback((next: Note[]) => {
    setNotes(next);
    const result = saveNotes(next);
    if (!result.ok) setError(result.error);
    else setError(null);
  }, []);

  // ── CRUD ────────────────────────────────────────────────────────────────

  const createNote = useCallback(
    (partial: Pick<Note, 'title' | 'content' | 'subjectId' | 'tags'>) => {
      const now = Date.now();
      const note: Note = {
        id: generateId(),
        isPinned: false,
        createdAt: now,
        updatedAt: now,
        ...partial,
      };
      persist([note, ...notes]);
      return note;
    },
    [notes, persist]
  );

  const updateNote = useCallback(
    (id: string, changes: Partial<Pick<Note, 'title' | 'content' | 'subjectId' | 'tags' | 'isPinned'>>) => {
      const next = notes.map((n) =>
        n.id === id ? { ...n, ...changes, updatedAt: Date.now() } : n
      );
      persist(next);
    },
    [notes, persist]
  );

  const deleteNote = useCallback(
    (id: string) => {
      persist(notes.filter((n) => n.id !== id));
    },
    [notes, persist]
  );

  const togglePin = useCallback(
    (id: string) => {
      const note = notes.find((n) => n.id === id);
      if (note) updateNote(id, { isPinned: !note.isPinned });
    },
    [notes, updateNote]
  );

  // ── Import (for seeding) ────────────────────────────────────────────────

  const importNotes = useCallback(
    (incoming: Note[]) => {
      persist([...incoming, ...notes]);
    },
    [notes, persist]
  );

  return {
    notes,
    error,
    isLoading,
    clearError: () => setError(null),
    createNote,
    updateNote,
    deleteNote,
    togglePin,
    importNotes,
  };
}
