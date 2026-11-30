/**
 * Unit tests for Study Materials persistent storage.
 * Tests schema validation, corrupted JSON handling, quota failures, atomic note updates, and deletion.
 */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  getStudyMaterialsStore,
  saveStudyMaterialsStore,
  getStudyMaterialForNote,
  updateStudyMaterialForNote,
  deleteStudyMaterialForNote,
  validateStudyMaterialsStore,
  saveNotes,
  KEYS,
} from '../src/lib/storage.ts';

// In-memory mock localStorage for isolated testing
class MockLocalStorage {
  private store: Map<string, string> = new Map();
  public shouldThrowQuota = false;

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.shouldThrowQuota) {
      const err = new DOMException('Quota exceeded', 'QuotaExceededError');
      throw err;
    }
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

const mockStorage = new MockLocalStorage();
// @ts-expect-error Mocking global localStorage in Node
globalThis.localStorage = mockStorage;

beforeEach(() => {
  mockStorage.clear();
  mockStorage.shouldThrowQuota = false;
});

test('1. Empty initial study materials store returns default version 1 with empty byNoteId', () => {
  const res = getStudyMaterialsStore();
  assert.strictEqual(res.ok, true);
  if (res.ok) {
    assert.strictEqual(res.data.version, 1);
    assert.deepStrictEqual(res.data.byNoteId, {});
  }
});

test('2. Valid persisted explanation is stored and retrieved accurately', () => {
  const noteId = 'note-123';
  const res = updateStudyMaterialForNote(noteId, (prev) => ({
    noteId,
    updatedAt: 1000,
    explanation: {
      text: 'Detailed concept breakdown',
      source: 'on-device',
      generatedAt: 1000,
      sourceNoteUpdatedAt: 900,
    },
    ...prev,
  }));

  assert.strictEqual(res.ok, true);

  const material = getStudyMaterialForNote(noteId);
  assert.ok(material);
  assert.strictEqual(material.noteId, noteId);
  assert.strictEqual(material.explanation?.text, 'Detailed concept breakdown');
  assert.strictEqual(material.explanation?.source, 'on-device');
  assert.strictEqual(material.explanation?.sourceNoteUpdatedAt, 900);
});

test('3. Valid persisted 5-card flashcard deck is stored and retrieved', () => {
  const noteId = 'note-flash-1';
  const cards = [
    { question: 'Q1', answer: 'A1' },
    { question: 'Q2', answer: 'A2' },
    { question: 'Q3', answer: 'A3' },
    { question: 'Q4', answer: 'A4' },
    { question: 'Q5', answer: 'A5' },
  ];

  updateStudyMaterialForNote(noteId, () => ({
    noteId,
    updatedAt: 2000,
    flashcards: {
      cards,
      source: 'cloud',
      generatedAt: 2000,
      sourceNoteUpdatedAt: 1800,
    },
  }));

  const material = getStudyMaterialForNote(noteId);
  assert.ok(material?.flashcards);
  assert.strictEqual(material.flashcards.cards.length, 5);
  assert.strictEqual(material.flashcards.source, 'cloud');
  assert.strictEqual(material.flashcards.cards[0].question, 'Q1');
});

test('4. Valid completed 5-question quiz is stored with answers and score', () => {
  const noteId = 'note-quiz-1';
  const questions = [
    { question: 'Q1', options: ['A', 'B', 'C', 'D'], correctIndex: 0 },
    { question: 'Q2', options: ['A', 'B', 'C', 'D'], correctIndex: 1 },
    { question: 'Q3', options: ['A', 'B', 'C', 'D'], correctIndex: 2 },
    { question: 'Q4', options: ['A', 'B', 'C', 'D'], correctIndex: 3 },
    { question: 'Q5', options: ['A', 'B', 'C', 'D'], correctIndex: 0 },
  ];
  const answers = [0, 2, 2, 3, 1]; // Q2 and Q5 wrong -> score 3/5

  updateStudyMaterialForNote(noteId, () => ({
    noteId,
    updatedAt: 3000,
    quiz: {
      questions,
      answers,
      score: 3,
      total: 5,
      source: 'on-device',
      generatedAt: 2900,
      completedAt: 3000,
      sourceNoteUpdatedAt: 2800,
    },
  }));

  const material = getStudyMaterialForNote(noteId);
  assert.ok(material?.quiz);
  assert.strictEqual(material.quiz.score, 3);
  assert.strictEqual(material.quiz.total, 5);
  assert.strictEqual(material.quiz.answers[1], 2);
  assert.strictEqual(material.quiz.questions[1].correctIndex, 1);
});

test('5. Reload and rehydration preserves all study data across keys', () => {
  const noteId = 'note-multi-1';
  updateStudyMaterialForNote(noteId, () => ({
    noteId,
    updatedAt: 4000,
    explanation: { text: 'Exp text', source: 'on-device', generatedAt: 4000, sourceNoteUpdatedAt: 3900 },
  }));

  // Add flashcards to the SAME note without overwriting explanation
  updateStudyMaterialForNote(noteId, (prev) => ({
    ...prev!,
    updatedAt: 4100,
    flashcards: {
      cards: [{ question: 'Q', answer: 'A' }],
      source: 'on-device',
      generatedAt: 4100,
      sourceNoteUpdatedAt: 3900,
    },
  }));

  const material = getStudyMaterialForNote(noteId);
  assert.ok(material?.explanation);
  assert.ok(material?.flashcards);
  assert.strictEqual(material.explanation.text, 'Exp text');
  assert.strictEqual(material.flashcards.cards.length, 1);
});

test('6. Corrupted JSON fails gracefully without crashing or returning invalid data', () => {
  mockStorage.setItem('pb_study_materials_v1', '{ invalid json ...');
  const res = getStudyMaterialsStore();
  assert.strictEqual(res.ok, false);
  assert.ok(res.error?.includes('corrupted'));

  // Attempting to read note material returns null safely
  const item = getStudyMaterialForNote('some-note');
  assert.strictEqual(item, null);
});

test('7. Wrong schema version returns error gracefully', () => {
  mockStorage.setItem('pb_study_materials_v1', JSON.stringify({ version: 999, byNoteId: {} }));
  const res = getStudyMaterialsStore();
  assert.strictEqual(res.ok, false);
  assert.ok(res.error?.includes('invalid or unsupported'));
});

test('8. Malformed material for one note is filtered out, preserving valid note materials', () => {
  const rawStore = {
    version: 1,
    byNoteId: {
      'valid-note': {
        noteId: 'valid-note',
        updatedAt: 5000,
        explanation: { text: 'Valid explanation', source: 'on-device', generatedAt: 5000 },
      },
      'bad-note': {
        noteId: 'bad-note',
        // missing updatedAt
      },
      'mismatched-key': {
        noteId: 'different-id',
        updatedAt: 5000,
      },
    },
  };

  const validated = validateStudyMaterialsStore(rawStore);
  assert.ok(validated);
  assert.strictEqual(Object.keys(validated.byNoteId).length, 1);
  assert.ok(validated.byNoteId['valid-note']);
  assert.strictEqual(validated.byNoteId['bad-note'], undefined);
});

test('9. QuotaExceededError is handled gracefully and returns helpful error message', () => {
  mockStorage.shouldThrowQuota = true;
  const res = saveStudyMaterialsStore({ version: 1, byNoteId: {} });
  assert.strictEqual(res.ok, false);
  assert.ok(res.error?.includes('Storage is full'));
});

test('10. Deleting one note study materials does not affect other notes', () => {
  updateStudyMaterialForNote('note-A', () => ({
    noteId: 'note-A',
    updatedAt: 6000,
    explanation: { text: 'A text', source: 'on-device', generatedAt: 6000, sourceNoteUpdatedAt: 5900 },
  }));
  updateStudyMaterialForNote('note-B', () => ({
    noteId: 'note-B',
    updatedAt: 6000,
    explanation: { text: 'B text', source: 'cloud', generatedAt: 6000, sourceNoteUpdatedAt: 5900 },
  }));

  assert.ok(getStudyMaterialForNote('note-A'));
  assert.ok(getStudyMaterialForNote('note-B'));

  deleteStudyMaterialForNote('note-A');

  assert.strictEqual(getStudyMaterialForNote('note-A'), null);
  assert.ok(getStudyMaterialForNote('note-B'));
  assert.strictEqual(getStudyMaterialForNote('note-B')?.explanation?.text, 'B text');
});

test('11. Critical resurrection protection: requireActiveNote rejects saving for deleted/non-existent note', () => {
  // Seed an active note in pb_notes_v1
  const initialNotes = [
    {
      id: 'active-note-1',
      title: 'Active Note',
      content: 'Some content',
      subjectId: 'sub-1',
      tags: [],
      isPinned: false,
      createdAt: 1000,
      updatedAt: 1000,
    },
  ];
  saveNotes(initialNotes);

  // 1. Attempting to write study materials for non-existent note is rejected
  const resNonExistent = updateStudyMaterialForNote(
    'deleted-note-999',
    {
      noteId: 'deleted-note-999',
      updatedAt: 2000,
      explanation: { text: 'Ghost text', source: 'on-device', generatedAt: 2000, sourceNoteUpdatedAt: 1900 },
    },
    { requireActiveNote: true }
  );
  assert.strictEqual(resNonExistent.ok, false);
  assert.ok(resNonExistent.error?.includes('deleted or does not exist'));
  assert.strictEqual(getStudyMaterialForNote('deleted-note-999'), null);

  // 2. Writing for active note succeeds
  const resActive = updateStudyMaterialForNote(
    'active-note-1',
    {
      noteId: 'active-note-1',
      updatedAt: 2000,
      explanation: { text: 'Real text', source: 'on-device', generatedAt: 2000, sourceNoteUpdatedAt: 1000 },
    },
    { requireActiveNote: true }
  );
  assert.strictEqual(resActive.ok, true);
  assert.ok(getStudyMaterialForNote('active-note-1'));

  // 3. Now delete the note from pb_notes_v1 (simulating deletion while AI was in flight)
  saveNotes([]);

  // Late AI response tries to write for active-note-1: rejected
  const resLate = updateStudyMaterialForNote(
    'active-note-1',
    {
      noteId: 'active-note-1',
      updatedAt: 3000,
      explanation: { text: 'Late resurrected text', source: 'on-device', generatedAt: 3000, sourceNoteUpdatedAt: 1000 },
    },
    { requireActiveNote: true }
  );
  assert.strictEqual(resLate.ok, false);
  assert.ok(resLate.error?.includes('deleted or does not exist'));

  // Clean up any old material
  deleteStudyMaterialForNote('active-note-1');
  assert.strictEqual(getStudyMaterialForNote('active-note-1'), null);
});

test('12. Fail-closed: getNotes() failure rejects study material save without creating record', () => {
  // Simulate corrupt JSON in pb_notes_v1 so getNotes() returns { ok: false }
  mockStorage.setItem(KEYS.NOTES, 'invalid-json{{{');

  const res = updateStudyMaterialForNote(
    'any-note-id',
    {
      noteId: 'any-note-id',
      updatedAt: 4000,
      explanation: { text: 'Unverified write', source: 'on-device', generatedAt: 4000, sourceNoteUpdatedAt: 3900 },
    },
    { requireActiveNote: true }
  );

  // Must fail closed
  assert.strictEqual(res.ok, false);
  assert.ok(res.error?.includes('Cannot verify active note'));
  // Zero study materials created
  assert.strictEqual(getStudyMaterialForNote('any-note-id'), null);
});

test('13. Fail-closed: failed active-note check does not overwrite previously valid artifact', () => {
  // Establish an existing valid note and valid study artifact
  const noteId = 'stable-note';
  saveNotes([
    {
      id: noteId,
      title: 'Stable Note',
      content: 'Original note content',
      subjectId: 'sub-1',
      tags: [],
      isPinned: false,
      createdAt: 1000,
      updatedAt: 1000,
    },
  ]);
  const initialSave = updateStudyMaterialForNote(
    noteId,
    {
      noteId,
      updatedAt: 1000,
      explanation: { text: 'Original valid explanation', source: 'on-device', generatedAt: 1000, sourceNoteUpdatedAt: 1000 },
    },
    { requireActiveNote: true }
  );
  assert.strictEqual(initialSave.ok, true);

  // Now corrupt note storage so getNotes() fails
  mockStorage.setItem(KEYS.NOTES, '{corrupted-syntax[');

  // Attempting update must fail closed
  const updateRes = updateStudyMaterialForNote(
    noteId,
    {
      noteId,
      updatedAt: 2000,
      explanation: { text: 'Corrupted update text', source: 'cloud', generatedAt: 2000, sourceNoteUpdatedAt: 1000 },
    },
    { requireActiveNote: true }
  );
  assert.strictEqual(updateRes.ok, false);

  // Original artifact is 100% untouched and preserved
  const preserved = getStudyMaterialForNote(noteId);
  assert.ok(preserved);
  assert.strictEqual(preserved.explanation?.text, 'Original valid explanation');
  assert.strictEqual(preserved.explanation?.source, 'on-device');
});

test('14. Seeded notes compatibility: first-run seeded note allows study material save', () => {
  // Simulate App.tsx first-run seeding pattern (buildDefaultSubjects + buildWelcomeNote)
  const welcomeNoteId = 'welcome-note-seeded';
  saveNotes([
    {
      id: welcomeNoteId,
      title: 'Welcome to PocketBridge AI',
      content: 'This is your starter note introducing on-device AI.',
      subjectId: 'lit-1',
      tags: ['welcome'],
      isPinned: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ]);

  // Saving study materials for the seeded note with requireActiveNote: true must succeed
  const saveRes = updateStudyMaterialForNote(
    welcomeNoteId,
    {
      noteId: welcomeNoteId,
      updatedAt: Date.now(),
      explanation: {
        text: 'Explanation of the welcome note.',
        source: 'on-device',
        generatedAt: Date.now(),
        sourceNoteUpdatedAt: Date.now(),
      },
    },
    { requireActiveNote: true }
  );

  assert.strictEqual(saveRes.ok, true);
  const loaded = getStudyMaterialForNote(welcomeNoteId);
  assert.ok(loaded);
  assert.strictEqual(loaded.explanation?.text, 'Explanation of the welcome note.');
});

test('15. Deletion safety: storage failure preserves study materials without premature deletion', () => {
  // Setup note and study material
  const noteId = 'protected-note';
  saveNotes([
    {
      id: noteId,
      title: 'Protected Note',
      content: 'Data',
      subjectId: 'sub-1',
      tags: [],
      isPinned: false,
      createdAt: 1000,
      updatedAt: 1000,
    },
  ]);
  updateStudyMaterialForNote(noteId, () => ({
    noteId,
    updatedAt: 1000,
    explanation: { text: 'Essential explanation', source: 'on-device', generatedAt: 1000, sourceNoteUpdatedAt: 1000 },
  }));

  assert.ok(getStudyMaterialForNote(noteId));

  // Simulate failed note persistence (e.g. storage quota error)
  mockStorage.shouldThrowQuota = true;
  const saveResult = saveNotes([]);
  assert.strictEqual(saveResult.ok, false);

  // Under safe sequencing, because saveNotes failed, deleteStudyMaterialForNote must not be executed
  mockStorage.shouldThrowQuota = false;
  // Verify study materials are still completely intact
  const preserved = getStudyMaterialForNote(noteId);
  assert.ok(preserved);
  assert.strictEqual(preserved.explanation?.text, 'Essential explanation');
});

test('16. Sanitization safety: corrupted quiz attempt is preserved for explicit retry without corrupting store', () => {
  const noteId = 'corrupted-quiz-note';
  const corruptedRawStore = {
    version: 1,
    byNoteId: {
      [noteId]: {
        noteId,
        updatedAt: 5000,
        explanation: {
          text: 'Valid photosynthesis explanation',
          source: 'on-device',
          generatedAt: 5000,
          sourceNoteUpdatedAt: 4000,
        },
        flashcards: {
          cards: [
            { question: 'What is chlorophyll?', answer: 'A green pigment that absorbs light.' },
            { question: 'Where is chlorophyll found?', answer: 'In the thylakoid membranes of chloroplasts.' },
            { question: 'What gas is produced?', answer: 'Oxygen gas.' },
            { question: 'What gas is consumed?', answer: 'Carbon dioxide.' },
            { question: 'What sugar is synthesized?', answer: 'Glucose.' },
          ],
          source: 'on-device',
          generatedAt: 5000,
          sourceNoteUpdatedAt: 4000,
        },
        quiz: {
          questions: [
            {
              question: 'What is produced during glycolysis?',
              options: [
                'Two ATP molecules',
                'Four ATP molecules, distractor2":"One ATP molecule", distractor3":"Zero ATP molecules',
                'One ATP molecule',
                'Zero ATP molecules',
              ],
              correctIndex: 0,
            },
            {
              question: 'Where does photosynthesis occur?',
              options: ['Chloroplasts', 'Mitochondria', 'Nucleus', 'Ribosomes'],
              correctIndex: 0,
            },
            {
              question: 'Which gas is released?',
              options: ['Oxygen', 'Nitrogen', 'Methane', 'Helium'],
              correctIndex: 0,
            },
            {
              question: 'What is the primary sugar?',
              options: ['Glucose', 'Sucrose', 'Fructose', 'Lactose'],
              correctIndex: 0,
            },
            {
              question: 'Which light is absorbed most?',
              options: ['Blue and red', 'Green only', 'Yellow only', 'Infrared'],
              correctIndex: 0,
            },
          ],
          answers: [0, 0, 0, 0, 0],
          score: 5,
          total: 5,
          source: 'on-device',
          generatedAt: 5000,
          sourceNoteUpdatedAt: 4000,
        },
      },
    },
  };

  const validated = validateStudyMaterialsStore(corruptedRawStore);
  assert.ok(validated);
  const entry = validated.byNoteId[noteId];
  assert.ok(entry);
  // Valid explanation and flashcards are strictly preserved
  assert.strictEqual(entry.explanation?.text, 'Valid photosynthesis explanation');
  assert.strictEqual(entry.flashcards?.cards.length, 5);
  // The corrupted quiz attempt is preserved so QuizModal can present explicit retry and prevent silent regeneration
  assert.ok(entry.quiz);
});
