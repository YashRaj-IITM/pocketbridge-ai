/**
 * Typed localStorage wrapper with error boundary.
 * Future: swap in IndexedDB or Firebase for sync when online.
 */

import type {
  Note,
  Subject,
  StorageResult,
  SavedStudyMaterial,
  StudyMaterialsStore,
} from '../types';
import { validateQuizQuestions } from './quizParser.ts';
import { validateFlashcards } from './flashcardParser.ts';

export const KEYS = {
  NOTES: 'pb_notes_v1',
  SUBJECTS: 'pb_subjects_v1',
  STUDY_MATERIALS: 'pb_study_materials_v1',
} as const;

function safeGet<T>(key: string): StorageResult<T[]> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ok: true, data: [] };
    return { ok: true, data: JSON.parse(raw) as T[] };
  } catch (e) {
    console.error(`[storage] Failed to read "${key}":`, e);
    return { ok: false, error: 'Failed to read from local storage.' };
  }
}

function safeSet<T>(key: string, value: T[]): StorageResult<void> {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true, data: undefined };
  } catch (e) {
    console.error(`[storage] Failed to write "${key}":`, e);
    // QuotaExceededError is the most likely cause
    return {
      ok: false,
      error:
        e instanceof DOMException && e.name === 'QuotaExceededError'
          ? 'Storage is full. Please delete some notes to continue.'
          : 'Failed to save. Your changes may not persist.',
    };
  }
}

// ── Notes ──────────────────────────────────────────────────────────────────

export function getNotes(): StorageResult<Note[]> {
  return safeGet<Note>(KEYS.NOTES);
}

export function saveNotes(notes: Note[]): StorageResult<void> {
  return safeSet<Note>(KEYS.NOTES, notes);
}

// ── Subjects ───────────────────────────────────────────────────────────────

export function getSubjects(): StorageResult<Subject[]> {
  return safeGet<Subject>(KEYS.SUBJECTS);
}

export function saveSubjects(subjects: Subject[]): StorageResult<void> {
  return safeSet<Subject>(KEYS.SUBJECTS, subjects);
}

// ── Persistent Study Materials ──────────────────────────────────────────────

function createEmptyStudyMaterialsStore(): StudyMaterialsStore {
  return { version: 1, byNoteId: {} };
}

export function validateStudyMaterialsStore(raw: unknown): StudyMaterialsStore | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (s.version !== 1 || !s.byNoteId || typeof s.byNoteId !== 'object') return null;

  const validatedByNoteId: Record<string, SavedStudyMaterial> = {};
  const entries = Object.entries(s.byNoteId as Record<string, unknown>);
  for (const [key, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    const m = val as Record<string, unknown>;
    if (typeof m.noteId !== 'string' || m.noteId !== key) continue;
    if (typeof m.updatedAt !== 'number') continue;

    const sanitized: SavedStudyMaterial = {
      noteId: m.noteId,
      updatedAt: m.updatedAt,
    };

    // Explanation validation
    if (m.explanation && typeof m.explanation === 'object') {
      const e = m.explanation as Record<string, unknown>;
      if (typeof e.text === 'string' && typeof e.generatedAt === 'number') {
        sanitized.explanation = m.explanation as SavedStudyMaterial['explanation'];
      }
    }

    // Flashcards validation
    if (m.flashcards && typeof m.flashcards === 'object') {
      const f = m.flashcards as Record<string, unknown>;
      if (
        Array.isArray(f.cards) &&
        typeof f.generatedAt === 'number' &&
        validateFlashcards(f.cards, { allowVariableCount: true }).valid
      ) {
        sanitized.flashcards = m.flashcards as SavedStudyMaterial['flashcards'];
      }
    }

    // Quiz validation: drop corrupted quiz without erasing explanation/flashcards or note
    if (m.quiz && typeof m.quiz === 'object') {
      const q = m.quiz as Record<string, unknown>;
      if (
        Array.isArray(q.questions) &&
        Array.isArray(q.answers) &&
        typeof q.score === 'number' &&
        typeof q.total === 'number' &&
        typeof q.completedAt === 'number' &&
        validateQuizQuestions(q.questions).valid
      ) {
        sanitized.quiz = m.quiz as SavedStudyMaterial['quiz'];
      }
    }

    validatedByNoteId[key] = sanitized;
  }

  return { version: 1, byNoteId: validatedByNoteId };
}

export function getStudyMaterialsStore(): StorageResult<StudyMaterialsStore> {
  try {
    const raw = localStorage.getItem(KEYS.STUDY_MATERIALS);
    if (!raw) return { ok: true, data: createEmptyStudyMaterialsStore() };

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error(`[storage] Failed to parse JSON for "${KEYS.STUDY_MATERIALS}"`);
      return { ok: false, error: 'Study materials data is corrupted.' };
    }

    const validated = validateStudyMaterialsStore(parsed);
    if (!validated) {
      console.error(`[storage] Invalid schema version or structure for "${KEYS.STUDY_MATERIALS}"`);
      return { ok: false, error: 'Study materials format is invalid or unsupported.' };
    }

    return { ok: true, data: validated };
  } catch (e) {
    console.error(`[storage] Failed to read "${KEYS.STUDY_MATERIALS}":`, e);
    return { ok: false, error: 'Failed to read study materials from storage.' };
  }
}

export function saveStudyMaterialsStore(store: StudyMaterialsStore): StorageResult<void> {
  try {
    localStorage.setItem(KEYS.STUDY_MATERIALS, JSON.stringify(store));
    return { ok: true, data: undefined };
  } catch (e) {
    console.error(`[storage] Failed to write "${KEYS.STUDY_MATERIALS}":`, e);
    return {
      ok: false,
      error:
        e instanceof DOMException && e.name === 'QuotaExceededError'
          ? 'Storage is full. Please delete some study materials to continue.'
          : 'Failed to save study materials.',
    };
  }
}

export function getStudyMaterialForNote(noteId: string): SavedStudyMaterial | null {
  const res = getStudyMaterialsStore();
  if (!res.ok) return null;
  return res.data.byNoteId[noteId] ?? null;
}

export function updateStudyMaterialForNote(
  noteId: string,
  updaterOrPartial:
    | Partial<SavedStudyMaterial>
    | ((prev: SavedStudyMaterial | undefined) => SavedStudyMaterial),
  options?: { requireActiveNote?: boolean }
): StorageResult<void> {
  if (options?.requireActiveNote) {
    const notesRes = getNotes();
    if (!notesRes.ok) {
      return {
        ok: false,
        error: `Cannot verify active note: ${notesRes.error}`,
      };
    }
    if (!notesRes.data.some((n) => n.id === noteId)) {
      return {
        ok: false,
        error: `Cannot save study materials: note "${noteId}" was deleted or does not exist.`,
      };
    }
  }

  const currentStoreRes = getStudyMaterialsStore();
  const store = currentStoreRes.ok ? currentStoreRes.data : createEmptyStudyMaterialsStore();

  const prev = store.byNoteId[noteId];
  const updated: SavedStudyMaterial =
    typeof updaterOrPartial === 'function'
      ? updaterOrPartial(prev)
      : { ...prev, ...updaterOrPartial };
  store.byNoteId[noteId] = updated;

  return saveStudyMaterialsStore(store);
}

export function deleteStudyMaterialForNote(noteId: string): StorageResult<void> {
  const currentStoreRes = getStudyMaterialsStore();
  if (!currentStoreRes.ok) return { ok: true, data: undefined };

  const store = currentStoreRes.data;
  if (store.byNoteId[noteId]) {
    delete store.byNoteId[noteId];
    return saveStudyMaterialsStore(store);
  }
  return { ok: true, data: undefined };
}

// ── Utilities ──────────────────────────────────────────────────────────────

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
