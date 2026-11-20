/**
 * Subject management hook.
 */
import { useState, useCallback, useEffect } from 'react';
import type { Subject, SubjectColor } from '../types';
import { getSubjects, saveSubjects, generateId } from '../lib/storage';

function loadSubjects(): { subjects: Subject[]; error: string | null } {
  const result = getSubjects();
  if (result.ok) return { subjects: result.data, error: null };
  return { subjects: [], error: result.error };
}

export function useSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>(() => loadSubjects().subjects);
  const [error, setError] = useState<string | null>(() => loadSubjects().error);

  useEffect(() => {
    // Reserved: attach Firebase / remote sync listener here in the next phase.
  }, []);

  const persist = useCallback((next: Subject[]) => {
    setSubjects(next);
    const result = saveSubjects(next);
    if (!result.ok) setError(result.error);
    else setError(null);
  }, []);

  const createSubject = useCallback(
    (name: string, color: SubjectColor, icon: string): Subject => {
      const subject: Subject = {
        id: generateId(),
        name,
        color,
        icon,
        createdAt: Date.now(),
      };
      persist([...subjects, subject]);
      return subject;
    },
    [subjects, persist]
  );

  const updateSubject = useCallback(
    (id: string, changes: Partial<Pick<Subject, 'name' | 'color' | 'icon'>>) => {
      persist(subjects.map((s) => (s.id === id ? { ...s, ...changes } : s)));
    },
    [subjects, persist]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      persist(subjects.filter((s) => s.id !== id));
    },
    [subjects, persist]
  );

  const importSubjects = useCallback(
    (incoming: Subject[]) => {
      persist([...incoming, ...subjects]);
    },
    [subjects, persist]
  );

  return {
    subjects,
    error,
    clearError: () => setError(null),
    createSubject,
    updateSubject,
    deleteSubject,
    importSubjects,
  };
}
