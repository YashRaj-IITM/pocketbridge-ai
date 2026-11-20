/**
 * Typed localStorage wrapper with error boundary.
 * Future: swap in IndexedDB or Firebase for sync when online.
 */

import type { Note, Subject, StorageResult } from '../types';

const KEYS = {
  NOTES: 'pb_notes_v1',
  SUBJECTS: 'pb_subjects_v1',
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

// ── Utilities ──────────────────────────────────────────────────────────────

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
