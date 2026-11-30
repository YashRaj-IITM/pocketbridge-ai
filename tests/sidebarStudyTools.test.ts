import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveSidebarStudyToolAction,
  type StudyToolType,
} from '../src/lib/sidebarStudyTools.ts';
import type { Note, View } from '../src/types/index.ts';

function createMockNote(id: string, title: string, isPinned = false): Note {
  return {
    id,
    title,
    content: `Content for ${title}`,
    subjectId: 'sub-1',
    tags: [],
    isPinned,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

describe('resolveSidebarStudyToolAction', () => {
  const note1 = createMockNote('note-1', 'Cellular Respiration', true);
  const note2 = createMockNote('note-2', 'Photosynthesis', false);
  const note3 = createMockNote('note-3', 'DNA Replication', false);
  const notes = [note1, note2, note3];

  it('navigates to notes view with clear filter when no notes exist', () => {
    const result = resolveSidebarStudyToolAction({
      toolType: 'explain',
      currentView: 'settings',
      notes: [],
      selectedNoteId: null,
    });

    assert.equal(result.action, 'navigate-notes');
    assert.equal(result.targetView, 'notes');
    assert.equal(result.clearFilter, true);
    assert.equal(result.modal, null);
    assert.equal(result.activeNote, undefined);
  });

  it('opens Explain directly for the first available note when selectedNoteId is null', () => {
    const result = resolveSidebarStudyToolAction({
      toolType: 'explain',
      currentView: 'settings',
      notes,
      selectedNoteId: null,
    });

    assert.equal(result.action, 'open-study-modal');
    assert.equal(result.targetView, 'notes');
    assert.equal(result.clearFilter, true);
    assert.equal(result.modal?.type, 'explain');
    assert.equal(result.modal?.note.id, 'note-1');
  });

  it('opens Flashcards directly for the explicitly selected note from Settings view', () => {
    const result = resolveSidebarStudyToolAction({
      toolType: 'flashcards',
      currentView: 'settings',
      notes,
      selectedNoteId: 'note-2',
    });

    assert.equal(result.action, 'open-study-modal');
    assert.equal(result.targetView, 'notes');
    assert.equal(result.modal?.type, 'flashcards');
    assert.equal(result.modal?.note.id, 'note-2');
    assert.equal(result.modal?.note.title, 'Photosynthesis');
  });

  it('opens Practice Quiz directly for the explicitly selected note from Subjects view', () => {
    const result = resolveSidebarStudyToolAction({
      toolType: 'quiz',
      currentView: 'subjects',
      notes,
      selectedNoteId: 'note-3',
      filterSubjectId: 'sub-1',
    });

    assert.equal(result.action, 'open-study-modal');
    assert.equal(result.targetView, 'notes');
    assert.equal(result.clearFilter, true);
    assert.equal(result.modal?.type, 'quiz');
    assert.equal(result.modal?.note.id, 'note-3');
  });

  it('falls back to first note if selectedNoteId was deleted or not found', () => {
    const result = resolveSidebarStudyToolAction({
      toolType: 'quiz',
      currentView: 'notes',
      notes,
      selectedNoteId: 'non-existent-note-id',
    });

    assert.equal(result.action, 'open-study-modal');
    assert.equal(result.modal?.type, 'quiz');
    assert.equal(result.modal?.note.id, 'note-1');
  });

  it('preserves pinned-note priority as default active target', () => {
    // Reorder unpinned first in the raw array:
    const reordered = [note2, note1, note3];
    const result = resolveSidebarStudyToolAction({
      toolType: 'flashcards',
      currentView: 'search',
      notes: reordered,
      selectedNoteId: null,
    });

    assert.equal(result.action, 'open-study-modal');
    // note1 is pinned so it has priority
    assert.equal(result.modal?.note.id, 'note-1');
  });

  it('supports all three study tool types across all application views', () => {
    const toolTypes: StudyToolType[] = ['explain', 'flashcards', 'quiz'];
    const views: View[] = ['notes', 'subjects', 'search', 'settings'];

    for (const toolType of toolTypes) {
      for (const view of views) {
        const result = resolveSidebarStudyToolAction({
          toolType,
          currentView: view,
          notes,
          selectedNoteId: 'note-2',
        });

        assert.equal(result.action, 'open-study-modal');
        assert.equal(result.targetView, 'notes');
        assert.equal(result.modal?.type, toolType);
        assert.equal(result.modal?.note.id, 'note-2');
      }
    }
  });
});
