/**
 * Seed data shown on first launch.
 * Gives new users a meaningful empty-state experience.
 */
import type { Subject, Note } from '../types';
import { generateId } from './storage';

export function buildDefaultSubjects(): Subject[] {
  const now = Date.now();
  return [
    { id: generateId(), name: 'Mathematics', color: 'blue', icon: '📐', createdAt: now },
    { id: generateId(), name: 'Science', color: 'green', icon: '🔬', createdAt: now },
    { id: generateId(), name: 'History', color: 'amber', icon: '📜', createdAt: now },
    { id: generateId(), name: 'Literature', color: 'violet', icon: '📚', createdAt: now },
  ];
}

export function buildWelcomeNote(subjectId: string): Note {
  const now = Date.now();
  return {
    id: generateId(),
    title: 'Welcome to PocketBridge AI 👋',
    content:
      'This is your offline-first learning notebook.\n\n' +
      '• Create notes for any subject\n' +
      '• Pin important notes to the top\n' +
      '• Search across all your notes instantly\n' +
      '• AI-powered explanations, flashcards and quizzes are coming soon!\n\n' +
      'Your notes are saved locally in your browser and work without an internet connection.',
    subjectId,
    tags: ['welcome', 'getting-started'],
    isPinned: true,
    createdAt: now,
    updatedAt: now,
  };
}
