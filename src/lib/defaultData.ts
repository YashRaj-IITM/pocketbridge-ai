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
      'Your hybrid-AI study notebook. Create notes, generate study materials and revisit saved work in this browser.\n\n' +
      '• Create and organize notes by subject\n' +
      '• Pin important notes to the top\n' +
      '• Search across all your notes instantly\n' +
      '• Generate clear AI explanations, 5 study flashcards and 5-question quizzes\n' +
      '• Review your quiz mistakes anytime using saved browser data\n\n' +
      'Questions and answer keys are AI-generated. Verify important answers against your study notes.',
    subjectId,
    tags: ['welcome', 'getting-started'],
    isPinned: true,
    createdAt: now,
    updatedAt: now,
  };
}
