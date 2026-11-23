import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveSelectedStudyNote } from '../src/lib/noteSelection.ts';
import type { Note } from '../src/types/index.ts';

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

describe('resolveSelectedStudyNote', () => {
  const note1 = createMockNote('note-1', 'First Note', true);
  const note2 = createMockNote('note-2', 'Second Note', false);
  const note3 = createMockNote('note-3', 'Third Note', false);
  const notes = [note1, note2, note3];

  it('returns undefined when the notes list is empty', () => {
    const result = resolveSelectedStudyNote([], null);
    assert.equal(result, undefined);
  });

  it('falls back to the first note when selectedId is null', () => {
    const result = resolveSelectedStudyNote(notes, null);
    assert.deepEqual(result, note1);
  });

  it('returns the matched note when selectedId matches an existing note', () => {
    const result = resolveSelectedStudyNote(notes, 'note-2');
    assert.deepEqual(result, note2);
  });

  it('falls back to the first note when selectedId was deleted or not found', () => {
    const result = resolveSelectedStudyNote(notes, 'deleted-id-999');
    assert.deepEqual(result, note1);
  });

  it('respects the caller provided order (e.g. pinned notes first)', () => {
    const reordered = [note2, note1, note3];
    const result = resolveSelectedStudyNote(reordered, null);
    assert.deepEqual(result, note2);
  });

  it('preserves distinct study materials isolation across multiple notes', () => {
    // When switching from note-1 to note-2, the active study note resolves precisely
    const selected1 = resolveSelectedStudyNote(notes, 'note-1');
    const selected2 = resolveSelectedStudyNote(notes, 'note-2');
    assert.notEqual(selected1?.id, selected2?.id);
    assert.equal(selected1?.id, 'note-1');
    assert.equal(selected2?.id, 'note-2');
  });
});
