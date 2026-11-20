/**
 * Full-text search across notes (title + content + tags).
 * Pure client-side — works fully offline.
 */
import { useMemo } from 'react';
import type { Note } from '../types';

function normalize(str: string) {
  return str.toLowerCase().trim();
}

export function useSearch(notes: Note[], query: string): Note[] {
  return useMemo(() => {
    const q = normalize(query);
    if (!q) return notes;
    return notes.filter((note) => {
      const haystack =
        normalize(note.title) +
        ' ' +
        normalize(note.content) +
        ' ' +
        note.tags.map(normalize).join(' ');
      return haystack.includes(q);
    });
  }, [notes, query]);
}
