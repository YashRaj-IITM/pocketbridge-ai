import type { Note } from '../types';

/**
 * Resolves the active study note from available notes and an optional user selection.
 *
 * Rules:
 * 1. If options is empty, returns undefined.
 * 2. If selectedId is non-null and exists in options, returns that note.
 * 3. If selectedId is null or not found in options (e.g. deleted or filtered),
 *    falls back to the first available note in options.
 */
export function resolveSelectedStudyNote(
  options: readonly Note[],
  selectedId: string | null,
): Note | undefined {
  if (options.length === 0) return undefined;
  if (!selectedId) return options[0];
  return options.find((n) => n.id === selectedId) ?? options[0];
}
