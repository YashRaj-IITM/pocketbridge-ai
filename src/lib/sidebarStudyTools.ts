/**
 * PocketBridge AI — Sidebar Study Tools Dispatcher
 *
 * Resolves the appropriate study tool action when a student activates
 * Explain, Flashcards, or Practice Quiz from the sidebar across any view.
 */
import type { Note, View } from '../types/index.ts';
import { resolveSelectedStudyNote } from './noteSelection.ts';

export type StudyToolType = 'explain' | 'flashcards' | 'quiz';

export type SidebarStudyModal = {
  type: StudyToolType;
  note: Note;
  mode?: 'normal' | 'review';
};

export type SidebarStudyToolResult =
  | {
      action: 'navigate-notes';
      targetView: 'notes';
      clearFilter: boolean;
      activeNote: undefined;
      modal: null;
    }
  | {
      action: 'open-study-modal';
      targetView: 'notes';
      clearFilter: boolean;
      activeNote: Note;
      modal: SidebarStudyModal;
    };

export function resolveSidebarStudyToolAction(params: {
  toolType: StudyToolType;
  currentView: View;
  notes: readonly Note[];
  selectedNoteId: string | null;
  filterSubjectId?: string | null;
}): SidebarStudyToolResult {
  const { toolType, notes, selectedNoteId } = params;

  // Order notes: pinned first, then chronological
  const pinned = notes.filter((n) => n.isPinned);
  const unpinned = notes.filter((n) => !n.isPinned);
  const studyOptions = [...pinned, ...unpinned];

  const activeNote = resolveSelectedStudyNote(studyOptions, selectedNoteId);

  // If no note exists at all in the library, route to notes view so user can create one
  if (!activeNote) {
    return {
      action: 'navigate-notes',
      targetView: 'notes',
      clearFilter: true,
      activeNote: undefined,
      modal: null,
    };
  }

  // Active note resolved: clear subject filter if switching from another view,
  // and directly open the requested study modal.
  return {
    action: 'open-study-modal',
    targetView: 'notes',
    clearFilter: params.currentView !== 'notes' || Boolean(params.filterSubjectId),
    activeNote,
    modal: {
      type: toolType,
      note: activeNote,
      mode: 'normal',
    },
  };
}
