// Core domain types for PocketBridge AI

export type Subject = {
  id: string;
  name: string;
  color: SubjectColor;
  icon: string;
  createdAt: number;
};

export type SubjectColor =
  | 'violet'
  | 'blue'
  | 'green'
  | 'amber'
  | 'rose'
  | 'cyan'
  | 'orange'
  | 'teal';

export type Note = {
  id: string;
  title: string;
  content: string;
  subjectId: string | null;
  tags: string[];
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
};

export type AIFeatureStatus = 'coming-soon' | 'offline' | 'online';

export type AIFeature = {
  id: string;
  label: string;
  description: string;
  icon: string;
  status: AIFeatureStatus;
};

export type StorageResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type View = 'notes' | 'subjects' | 'search' | 'settings';

export type ThemePreference = 'light' | 'dark' | 'system';

// ── Persistent Study Materials ──────────────────────────────────────────────

export type SavedProvenance = 'on-device' | 'cloud' | 'unknown';

export type SavedExplanation = {
  text: string;
  source: SavedProvenance;
  generatedAt: number;
  sourceNoteUpdatedAt: number;
};

export type SavedFlashcard = {
  question: string;
  answer: string;
};

export type SavedFlashcardDeck = {
  cards: SavedFlashcard[];
  source: SavedProvenance;
  generatedAt: number;
  sourceNoteUpdatedAt: number;
};

export type SavedQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
};

export type SavedQuizAttempt = {
  questions: SavedQuizQuestion[];
  answers: (number | null)[];
  score: number;
  total: number;
  source: SavedProvenance;
  generatedAt: number;
  completedAt: number;
  sourceNoteUpdatedAt: number;
};

export type SavedStudyMaterial = {
  noteId: string;
  updatedAt: number;
  explanation?: SavedExplanation;
  flashcards?: SavedFlashcardDeck;
  quiz?: SavedQuizAttempt;
};

export type StudyMaterialsStore = {
  version: 1;
  byNoteId: Record<string, SavedStudyMaterial>;
};
