/**
 * Notes view — the main dashboard panel.
 *
 * Implements Phase 17D Active Academic Workspace:
 * - Active-study section directly beneath header for instant learning access
 * - Prominent contextual AI action group (Explain, Flashcards, Practice Quiz, Review Mistakes)
 * - Single unified note library with pinned notes first without empty row gaps
 * - Single unified note selector and card-click selection (eliminates redundant dropdowns)
 * - Natural student copy throughout
 */
import { useState } from 'react';
import {
  Plus,
  FileText,
  Search,
  Layers,
  ClipboardCheck,
  RotateCcw,
  Check,
  Lightbulb,
} from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { NoteEditor } from '../components/NoteEditor';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { ExplainModal } from '../components/ExplainModal';
import { FlashcardsModal } from '../components/FlashcardsModal';
import { QuizModal } from '../components/QuizModal';
import { ThemeTogglePopover } from '../components/ThemeTogglePopover';
import { resolveSelectedStudyNote } from '../lib/noteSelection';
import { getStudyMaterialForNote } from '../lib/storage';
import { validateQuizQuestions } from '../lib/quizParser';
import type { Note, Subject } from '../types';

type NotesViewProps = {
  notes: Note[];
  subjects: Subject[];
  filterSubjectId: string | null;
  onNavigateSearch: () => void;
  onCreateNote: (data: Pick<Note, 'title' | 'content' | 'subjectId' | 'tags' | 'isPinned'>) => void;
  onUpdateNote: (id: string, changes: Partial<Pick<Note, 'title' | 'content' | 'subjectId' | 'tags' | 'isPinned'>>) => void;
  onDeleteNote: (id: string) => void;
  onTogglePin: (id: string) => void;
  activeStudyNoteId?: string | null;
  onSelectStudyNote?: (id: string) => void;
  onOpenStudyModal?: (modal: {
    type: 'explain' | 'flashcards' | 'quiz';
    note: Note;
    mode?: 'normal' | 'review';
  }) => void;
};

export function NotesView({
  notes,
  subjects,
  filterSubjectId,
  onNavigateSearch,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onTogglePin,
  activeStudyNoteId,
  onSelectStudyNote,
  onOpenStudyModal,
}: NotesViewProps) {
  const [showEditor, setShowEditor] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);
  const [internalSelectedNoteId, setInternalSelectedNoteId] = useState<string | null>(null);
  const [explainingNote, setExplainingNote] = useState<Note | null>(null);
  const [flashcardsNote, setFlashcardsNote] = useState<Note | null>(null);
  const [quizNote, setQuizNote] = useState<Note | null>(null);
  const [quizInitialMode, setQuizInitialMode] = useState<'normal' | 'review'>('normal');

  const displayNotes = filterSubjectId
    ? notes.filter((n) => n.subjectId === filterSubjectId)
    : notes;

  const pinned = displayNotes.filter((n) => n.isPinned);
  const unpinned = displayNotes.filter((n) => !n.isPinned);
  const subject = subjects.find((s) => s.id === filterSubjectId);

  // Unified note selection for all AI study features:
  // Pinned first, then unpinned. If the chosen note was deleted or filtered out,
  // falls back to the first visible note.
  const studyOptions = [...pinned, ...unpinned];
  const effectiveSelectedNoteId = activeStudyNoteId ?? internalSelectedNoteId;
  const selectedStudyNote = resolveSelectedStudyNote(studyOptions, effectiveSelectedNoteId);

  // Read saved study material for the selected note
  const savedMaterial = selectedStudyNote ? getStudyMaterialForNote(selectedStudyNote.id) : null;
  const hasSavedExplain = Boolean(savedMaterial?.explanation);
  const explainSource =
    savedMaterial?.explanation?.source === 'on-device' ? 'on-device'
    : savedMaterial?.explanation?.source === 'cloud' ? 'cloud'
    : null;

  const hasSavedFlashcards = Boolean(savedMaterial?.flashcards);
  const flashcardsSource =
    savedMaterial?.flashcards?.source === 'on-device' ? 'on-device'
    : savedMaterial?.flashcards?.source === 'cloud' ? 'cloud'
    : null;

  const savedQuiz = savedMaterial?.quiz;
  const isSavedQuizValid = Boolean(savedQuiz && validateQuizQuestions(savedQuiz.questions).valid);
  const hasSavedQuiz = isSavedQuizValid;
  const quizSource =
    savedQuiz?.source === 'on-device' ? 'on-device'
    : savedQuiz?.source === 'cloud' ? 'cloud'
    : null;
  const quizMistakes = savedQuiz ? savedQuiz.total - savedQuiz.score : 0;

  const explainTarget = selectedStudyNote;
  const flashcardsTarget = selectedStudyNote;
  const quizTarget = selectedStudyNote;

  // Contextual primary recommendation based on study progression:
  // 1. If no explanation saved: start with Explain Concept (primary)
  // 2. If explanation saved, but flashcards not saved: Create Flashcards (primary)
  // 3. If flashcards saved, but quiz not taken: Practise Quiz (primary)
  // 4. If quiz taken and mistakes exist: Review Mistakes (primary)
  // 5. If everything completed: View Explanation (primary)
  const primaryAction: 'explain' | 'flashcards' | 'quiz' | 'mistakes' =
    !hasSavedExplain ? 'explain'
    : !hasSavedFlashcards ? 'flashcards'
    : !hasSavedQuiz ? 'quiz'
    : quizMistakes > 0 ? 'mistakes'
    : 'explain';

  const primaryBtnClass = `
    flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold
    bg-[#1F3A5F] hover:bg-[#162C48] text-white
    dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418]
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors shadow-2xs min-h-[42px]
    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
  `;

  const secondaryBtnClass = `
    flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold
    border border-[#DDD8CD] dark:border-[#34373D]
    bg-[#FCFBF8] dark:bg-[#1E2024]
    text-[#1F2328] dark:text-[#E8E6E1]
    hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors shadow-2xs min-h-[42px]
    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
  `;

  function subjectOf(note: Note) {
    return subjects.find((s) => s.id === note.subjectId);
  }

  function handleExplain() {
    // Ignore repeat clicks while an explanation is already open/generating.
    if (!explainTarget) return;
    if (onOpenStudyModal) {
      onOpenStudyModal({ type: 'explain', note: explainTarget });
    } else if (!explainingNote) {
      setExplainingNote(explainTarget);
    }
  }

  function handleFlashcards() {
    // Ignore repeat clicks while flashcards are already open/generating.
    if (!flashcardsTarget) return;
    if (onOpenStudyModal) {
      onOpenStudyModal({ type: 'flashcards', note: flashcardsTarget });
    } else if (!flashcardsNote) {
      setFlashcardsNote(flashcardsTarget);
    }
  }

  function handleQuiz() {
    if (!quizTarget) return;
    if (onOpenStudyModal) {
      onOpenStudyModal({ type: 'quiz', note: quizTarget, mode: 'normal' });
    } else if (!quizNote) {
      setQuizInitialMode('normal');
      setQuizNote(quizTarget);
    }
  }

  function handleReviewMistakes() {
    if (!quizTarget) return;
    if (onOpenStudyModal) {
      onOpenStudyModal({ type: 'quiz', note: quizTarget, mode: 'review' });
    } else if (!quizNote) {
      setQuizInitialMode('review');
      setQuizNote(quizTarget);
    }
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="shrink-0 z-10 bg-[#FCFBF8]/95 dark:bg-[#1E2024]/95 backdrop-blur-md border-b border-[#DDD8CD] dark:border-[#34373D] px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-xl font-semibold text-[#1F2328] dark:text-[#E8E6E1]">
              {subject ? (
                <span className="flex items-center gap-2">
                  <span aria-hidden="true">{subject.icon}</span>
                  {subject.name}
                </span>
              ) : (
                'My Notes'
              )}
            </h1>
            <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] mt-0.5">
              {displayNotes.length} {displayNotes.length === 1 ? 'note' : 'notes'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onNavigateSearch}
              aria-label="Search notes"
              className="p-2 rounded-lg text-[#5B6068] dark:text-[#A3A7AE] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] transition-colors"
            >
              <Search size={18} />
            </button>
            <ThemeTogglePopover />
            <button
              type="button"
              onClick={() => { setEditingNote(null); setShowEditor(true); }}
              className="
                flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold
                bg-[#1F3A5F] hover:bg-[#162C48] text-white
                dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418]
                shadow-xs
                focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                transition-colors min-h-[38px]
              "
            >
              <Plus size={16} />
              <span className="hidden sm:inline">New Note</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable workspace content */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-4 sm:p-6 pb-6 sm:pb-8 space-y-6">
        {/* Empty state */}
        {displayNotes.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#F0EDE5] dark:bg-[#25282D] border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center mb-4">
              <FileText size={28} className="text-[#5B6068] dark:text-[#A3A7AE]" />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base mb-1">
              No notes yet
            </h2>
            <p className="text-sm text-[#5B6068] dark:text-[#A3A7AE] max-w-xs mb-4">
              {filterSubjectId
                ? `Create your first note for ${subject?.name ?? 'this subject'}.`
                : 'Create your first note to get started.'}
            </p>
            <button
              onClick={() => { setEditingNote(null); setShowEditor(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] text-sm font-semibold transition-colors"
            >
              <Plus size={16} />
              Create a note
            </button>
          </div>
        )}

        {/* ── Active Study Workspace (Prominent Contextual AI directly beneath header) ── */}
        {selectedStudyNote && (
          <section
            aria-labelledby="active-study-heading"
            className="
              p-4 sm:p-5 rounded-xl
              bg-[#FCFBF8] dark:bg-[#1E2024]
              border border-[#DDD8CD] dark:border-[#34373D]
              shadow-xs space-y-3.5
            "
          >
            {/* Context bar: active note title, subject badge & fast note switcher */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[#1F3A5F] dark:text-[#8FB0E0]">
                    Active Study Note
                  </span>
                  {!subject && subjectOf(selectedStudyNote) && (
                    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-[#F0EDE5] dark:bg-[#25282D] text-[#5B6068] dark:text-[#A3A7AE] border border-[#DDD8CD] dark:border-[#34373D]">
                      <span aria-hidden="true">{subjectOf(selectedStudyNote)?.icon}</span>
                      {subjectOf(selectedStudyNote)?.name}
                    </span>
                  )}
                  <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE] hidden sm:inline">
                    · Select a note below or use switcher
                  </span>
                </div>
                <h2
                  id="active-study-heading"
                  className="font-serif font-semibold text-base sm:text-lg text-[#1F2328] dark:text-[#E8E6E1] truncate mt-1"
                >
                  {selectedStudyNote.title}
                </h2>
              </div>

              {/* Fast switcher to change active study note without scrolling */}
              <div className="shrink-0 w-full sm:w-auto max-w-full">
                <label htmlFor="active-note-select" className="sr-only">
                  Switch active study note
                </label>
                <select
                  id="active-note-select"
                  value={selectedStudyNote.id}
                  onChange={(e) => {
                    const nextId = e.target.value || null;
                    if (nextId) onSelectStudyNote?.(nextId);
                    setInternalSelectedNoteId(nextId);
                  }}
                  className="
                    w-full sm:w-72 max-w-full px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium truncate
                    bg-[#F7F5F0] dark:bg-[#16171A]
                    text-[#1F2328] dark:text-[#E8E6E1]
                    border-[#DDD8CD] dark:border-[#34373D]
                    focus:outline-none focus:ring-2 focus:ring-[#2F5D9E] dark:focus:ring-[#A6C0E8] focus:border-transparent
                  "
                >
                  {studyOptions.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.isPinned ? '📌 ' : ''}{n.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Saved study materials pills */}
            {(hasSavedExplain || hasSavedFlashcards || hasSavedQuiz) && (
              <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-[#F0EDE5] dark:border-[#2A2D33]">
                <span className="text-xs font-semibold text-[#5B6068] dark:text-[#A3A7AE]">
                  Saved:
                </span>
                {hasSavedExplain && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] font-mono">
                    <Check size={12} className="text-emerald-700 dark:text-emerald-400" />
                    Explanation {explainSource === 'on-device' ? '(Gemini Nano)' : explainSource === 'cloud' ? '(Cloud AI)' : 'ready'}
                  </span>
                )}
                {hasSavedFlashcards && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] font-mono tabular-nums">
                    <Check size={12} className="text-emerald-700 dark:text-emerald-400" />
                    {savedMaterial?.flashcards?.cards?.length ?? 5} Flashcards {flashcardsSource === 'on-device' ? '(Gemini Nano)' : flashcardsSource === 'cloud' ? '(Cloud AI)' : ''}
                  </span>
                )}
                {hasSavedQuiz && savedQuiz && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F0EDE5] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] font-mono tabular-nums">
                    <Check size={12} className="text-emerald-700 dark:text-emerald-400" />
                    Quiz: {savedQuiz.score}/{savedQuiz.total} ({Math.round((savedQuiz.score / savedQuiz.total) * 100)}%) {quizSource === 'on-device' ? '(Gemini Nano)' : quizSource === 'cloud' ? '(Cloud AI)' : ''}
                  </span>
                )}
              </div>
            )}

            {/* Horizontal AI action group with contextual hierarchy */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-0.5">
              <button
                id="ai-card-explain"
                type="button"
                onClick={handleExplain}
                disabled={!explainTarget || explainingNote !== null}
                className={primaryAction === 'explain' ? primaryBtnClass : secondaryBtnClass}
              >
                <Lightbulb size={16} aria-hidden="true" />
                <span>{hasSavedExplain ? 'View Explanation' : 'Explain Concept'}</span>
              </button>

              <button
                id="ai-card-flashcards"
                type="button"
                onClick={handleFlashcards}
                disabled={!flashcardsTarget || flashcardsNote !== null}
                className={primaryAction === 'flashcards' ? primaryBtnClass : secondaryBtnClass}
              >
                <Layers size={16} aria-hidden="true" />
                <span>{hasSavedFlashcards ? 'Review Flashcards' : 'Create Flashcards'}</span>
              </button>

              <div className="flex gap-2">
                <button
                  id="ai-card-quiz"
                  type="button"
                  onClick={handleQuiz}
                  disabled={!quizTarget || quizNote !== null}
                  className={`${primaryAction === 'quiz' ? primaryBtnClass : secondaryBtnClass} flex-1`}
                >
                  <ClipboardCheck size={16} aria-hidden="true" />
                  <span>{hasSavedQuiz ? 'Retake Quiz' : 'Practise Quiz'}</span>
                </button>

                {hasSavedQuiz && quizMistakes > 0 && (
                  <button
                    type="button"
                    onClick={handleReviewMistakes}
                    disabled={!quizTarget || quizNote !== null}
                    title="Review missed questions from last quiz"
                    aria-label={`Review ${quizMistakes} missed question${quizMistakes !== 1 ? 's' : ''}`}
                    className={`
                      flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold
                      ${primaryAction === 'mistakes'
                        ? 'bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-amber-950 shadow-2xs'
                        : 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                      }
                      transition-colors min-h-[42px] shrink-0
                      focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500
                    `}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Mistakes ({quizMistakes})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Hybrid AI routing disclosure */}
            <p className="text-[11px] text-[#5B6068] dark:text-[#A3A7AE]">
              Uses on-device AI (Gemini Nano) when available; otherwise routes securely to cloud AI. Generated study materials save locally for instant offline review.
            </p>
          </section>
        )}

        {/* ── Unified Note Library (Pinned notes first with badge, no empty row gaps) ── */}
        {displayNotes.length > 0 && (
          <section aria-labelledby="notes-library-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="notes-library-heading"
                className="text-xs font-semibold text-[#5B6068] dark:text-[#A3A7AE]"
              >
                {pinned.length > 0
                  ? `Notes (${displayNotes.length} · ${pinned.length} pinned)`
                  : `Notes (${displayNotes.length})`}
              </h2>
              <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE] hidden sm:inline">
                Click any note to make it your active study target
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {studyOptions.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  subject={subjectOf(note)}
                  isSelectedForStudy={selectedStudyNote?.id === note.id}
                  onSelectForStudy={() => {
                    onSelectStudyNote?.(note.id);
                    setInternalSelectedNoteId(note.id);
                  }}
                  onEdit={() => { setEditingNote(note); setShowEditor(true); }}
                  onDelete={() => setDeletingNote(note)}
                  onTogglePin={() => onTogglePin(note.id)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Modals */}
      {showEditor && (
        <NoteEditor
          note={editingNote ?? undefined}
          subjects={subjects}
          defaultSubjectId={filterSubjectId}
          onSave={(data: Pick<Note, 'title' | 'content' | 'subjectId' | 'tags' | 'isPinned'>) => {
            if (editingNote) {
              onUpdateNote(editingNote.id, data);
            } else {
              onCreateNote(data);
            }
          }}
          onClose={() => { setShowEditor(false); setEditingNote(null); }}
        />
      )}

      {deletingNote && (
        <ConfirmDelete
          title={deletingNote.title}
          onConfirm={() => onDeleteNote(deletingNote.id)}
          onClose={() => setDeletingNote(null)}
        />
      )}

      {/* Modals: local fallback when root modal dispatcher is not supplied */}
      {!onOpenStudyModal && explainingNote && (
        <ExplainModal
          note={explainingNote}
          onClose={() => setExplainingNote(null)}
        />
      )}

      {!onOpenStudyModal && flashcardsNote && (
        <FlashcardsModal
          note={flashcardsNote}
          onClose={() => setFlashcardsNote(null)}
        />
      )}

      {!onOpenStudyModal && quizNote && (
        <QuizModal
          note={quizNote}
          initialMode={quizInitialMode}
          onClose={() => {
            setQuizNote(null);
            setQuizInitialMode('normal');
          }}
        />
      )}
    </div>
  );
}
