/**
 * Notes view — the main dashboard panel.
 */
import { useState } from 'react';
import { Plus, Pin, FileText, Search, RotateCcw } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { NoteEditor } from '../components/NoteEditor';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { AIFeatureCard } from '../components/AIFeatureCard';
import { ExplainModal } from '../components/ExplainModal';
import { FlashcardsModal } from '../components/FlashcardsModal';
import { QuizModal } from '../components/QuizModal';
import { ThemeTogglePopover } from '../components/ThemeTogglePopover';
import { resolveSelectedStudyNote } from '../lib/noteSelection';
import { getStudyMaterialForNote } from '../lib/storage';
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
}: NotesViewProps) {
  const [showEditor, setShowEditor] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);
  const [selectedStudyNoteId, setSelectedStudyNoteId] = useState<string | null>(null);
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
  const selectedStudyNote = resolveSelectedStudyNote(studyOptions, selectedStudyNoteId);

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
  const hasSavedQuiz = Boolean(savedQuiz);
  const quizSource =
    savedQuiz?.source === 'on-device' ? 'on-device'
    : savedQuiz?.source === 'cloud' ? 'cloud'
    : null;
  const quizMistakes = savedQuiz ? savedQuiz.total - savedQuiz.score : 0;

  const explainTarget = selectedStudyNote;
  const flashcardsTarget = selectedStudyNote;
  const quizTarget = selectedStudyNote;

  function subjectOf(note: Note) {
    return subjects.find((s) => s.id === note.subjectId);
  }

  function handleExplain() {
    // Ignore repeat clicks while an explanation is already open/generating.
    if (!explainTarget || explainingNote) return;
    setExplainingNote(explainTarget);
  }

  function handleFlashcards() {
    // Ignore repeat clicks while flashcards are already open/generating.
    if (!flashcardsTarget || flashcardsNote) return;
    setFlashcardsNote(flashcardsTarget);
  }

  function handleQuiz() {
    if (!quizTarget || quizNote) return;
    setQuizInitialMode('normal');
    setQuizNote(quizTarget);
  }

  function handleReviewMistakes() {
    if (!quizTarget || quizNote) return;
    setQuizInitialMode('review');
    setQuizNote(quizTarget);
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#FCFBF8]/95 dark:bg-[#1E2024]/95 backdrop-blur-md border-b border-[#DDD8CD] dark:border-[#34373D] px-6 py-4">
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
      </div>

      <div className="p-6 space-y-6">
        {/* Empty state */}
        {displayNotes.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
              <FileText size={28} className="text-gray-400" />
            </div>
            <h2 className="font-semibold text-gray-700 dark:text-gray-300 text-base mb-1">
              No notes yet
            </h2>
            <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs mb-4">
              {filterSubjectId
                ? `Create your first note for ${subject?.name ?? 'this subject'}.`
                : 'Create your first note to get started.'}
            </p>
            <button
              onClick={() => { setEditingNote(null); setShowEditor(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] text-sm font-medium transition-colors"
            >
              <Plus size={16} />
              Create a note
            </button>
          </div>
        )}

        {/* Pinned section */}
        {pinned.length > 0 && (
          <section aria-labelledby="pinned-heading">
            <h2 id="pinned-heading" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              <Pin size={12} />
              Pinned Notes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {pinned.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  subject={subjectOf(note)}
                  isSelectedForStudy={selectedStudyNote?.id === note.id}
                  onSelectForStudy={() => setSelectedStudyNoteId(note.id)}
                  onEdit={() => { setEditingNote(note); setShowEditor(true); }}
                  onDelete={() => setDeletingNote(note)}
                  onTogglePin={() => onTogglePin(note.id)}
                />
              ))}
            </div>
          </section>
        )}

        {/* All / Recent notes */}
        {unpinned.length > 0 && (
          <section aria-labelledby="notes-heading">
            {pinned.length > 0 && (
              <h2 id="notes-heading" className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
                All Notes
              </h2>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {unpinned.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  subject={subjectOf(note)}
                  isSelectedForStudy={selectedStudyNote?.id === note.id}
                  onSelectForStudy={() => setSelectedStudyNoteId(note.id)}
                  onEdit={() => { setEditingNote(note); setShowEditor(true); }}
                  onDelete={() => setDeletingNote(note)}
                  onTogglePin={() => onTogglePin(note.id)}
                />
              ))}
            </div>
          </section>
        )}

        {/* AI features section */}
        {displayNotes.length > 0 && (
          <section aria-labelledby="ai-heading" className="pt-6 border-t border-slate-200/80 dark:border-gray-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
              <div>
                <h2 id="ai-heading" className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  AI Learning Tools
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Generated materials save locally in your browser for instant review without new AI requests.
                </p>
              </div>
            </div>

            {/* Returning Student Active Note Strip */}
            {selectedStudyNote && (
              <div className="mb-5 p-3.5 sm:p-4 rounded-xl bg-[#F0EDE5]/60 dark:bg-[#1E2024] border border-[#DDD8CD] dark:border-[#34373D] flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1F3A5F] dark:text-[#8FB0E0]">
                      Active Note for Study
                    </span>
                    <span className="text-[#5B6068] dark:text-[#A3A7AE] hidden sm:inline">·</span>
                    <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                      Click any note above to switch
                    </span>
                  </div>
                  <h3 className="font-serif font-semibold text-sm sm:text-base text-[#1F2328] dark:text-[#E8E6E1] truncate mt-0.5">
                    {selectedStudyNote.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {hasSavedExplain && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#FCFBF8] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs">
                      Explanation ready
                    </span>
                  )}
                  {hasSavedFlashcards && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#FCFBF8] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs tabular-nums">
                      {savedMaterial?.flashcards?.cards?.length ?? 5} Flashcards
                    </span>
                  )}
                  {hasSavedQuiz && savedQuiz && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#FCFBF8] dark:bg-[#25282D] text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] shadow-2xs tabular-nums">
                      Quiz: {savedQuiz.score}/{savedQuiz.total} ({Math.round((savedQuiz.score / savedQuiz.total) * 100)}%)
                    </span>
                  )}
                  {hasSavedQuiz && quizMistakes > 0 && (
                    <button
                      type="button"
                      onClick={handleReviewMistakes}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 transition-colors shadow-2xs"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      Review Mistakes ({quizMistakes})
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <AIFeatureCard
                id="ai-card-explain"
                icon="explain"
                title="Explain"
                description="Deep concept breakdowns"
                detail="Pick a note and get a clear explanation. Uses on-device AI when available; otherwise, your note is sent to cloud AI for generation."
                inferenceSource={explainSource}
                isSaved={hasSavedExplain}
                savedStatusText={hasSavedExplain ? 'Saved explanation · Instant local review' : undefined}
                action={{
                  label: hasSavedExplain ? 'View explanation' : 'Explain note',
                  onClick: handleExplain,
                  disabled: !explainTarget || explainingNote !== null,
                  disabledReason: 'Choose a note to explain',
                }}
              >
                <div>
                  <label
                    htmlFor="explain-note-select"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Note to explain
                  </label>
                  <select
                    id="explain-note-select"
                    value={selectedStudyNote?.id ?? ''}
                    onChange={(e) => setSelectedStudyNoteId(e.target.value || null)}
                    className="
                      w-full px-3 py-2 rounded-lg border text-sm
                      bg-[#FCFBF8] dark:bg-[#1E2024]
                      text-[#1F2328] dark:text-[#E8E6E1]
                      border-[#DDD8CD] dark:border-[#34373D]
                      focus:outline-none focus:ring-2 focus:ring-[#2F5D9E] dark:focus:ring-[#A6C0E8] focus:border-transparent
                    "
                  >
                    {studyOptions.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>
              </AIFeatureCard>
              <AIFeatureCard
                id="ai-card-flashcards"
                icon="flashcards"
                title="Flashcards"
                description="Auto-generated review cards"
                detail="Pick a note and get five study flashcards. Uses on-device AI when available; otherwise, your note is sent to cloud AI for generation."
                inferenceSource={flashcardsSource}
                isSaved={hasSavedFlashcards}
                savedStatusText={
                  hasSavedFlashcards
                    ? `${savedMaterial?.flashcards?.cards?.length ?? 5} study cards saved · Instant local review`
                    : undefined
                }
                action={{
                  label: hasSavedFlashcards ? 'Review flashcards' : 'Create flashcards',
                  onClick: handleFlashcards,
                  disabled: !flashcardsTarget || flashcardsNote !== null,
                  disabledReason: 'Choose a note to turn into flashcards',
                }}
              >
                <div>
                  <label
                    htmlFor="flashcards-note-select"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Note for flashcards
                  </label>
                  <select
                    id="flashcards-note-select"
                    value={selectedStudyNote?.id ?? ''}
                    onChange={(e) => setSelectedStudyNoteId(e.target.value || null)}
                    className="
                      w-full px-3 py-2 rounded-lg border text-sm
                      bg-[#FCFBF8] dark:bg-[#1E2024]
                      text-[#1F2328] dark:text-[#E8E6E1]
                      border-[#DDD8CD] dark:border-[#34373D]
                      focus:outline-none focus:ring-2 focus:ring-[#2F5D9E] dark:focus:ring-[#A6C0E8] focus:border-transparent
                    "
                  >
                    {studyOptions.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>
              </AIFeatureCard>
              <AIFeatureCard
                id="ai-card-quiz"
                icon="quiz"
                title="Quiz Me"
                description="Five multiple-choice practice questions"
                detail="Pick a note and test yourself with five questions. Uses on-device AI when available; otherwise, your note is sent to cloud AI for generation."
                inferenceSource={quizSource}
                isSaved={hasSavedQuiz}
                savedStatusText={
                  hasSavedQuiz && savedQuiz
                    ? `Last score: ${savedQuiz.score}/${savedQuiz.total} (${Math.round((savedQuiz.score / savedQuiz.total) * 100)}%) · ${
                        quizMistakes === 0 ? '0 mistakes' : `${quizMistakes} missed`
                      }`
                    : undefined
                }
                secondaryAction={
                  hasSavedQuiz && quizMistakes > 0
                    ? {
                        label: `Review Mistakes (${quizMistakes})`,
                        onClick: handleReviewMistakes,
                        disabled: !quizTarget || quizNote !== null,
                      }
                    : undefined
                }
                action={{
                  label: hasSavedQuiz ? 'Retake or view quiz' : 'Start quiz',
                  onClick: handleQuiz,
                  disabled: !quizTarget || quizNote !== null,
                  disabledReason: 'Choose a note to quiz yourself on',
                }}
              >
                <div>
                  <label
                    htmlFor="quiz-note-select"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Note for quiz
                  </label>
                  <select
                    id="quiz-note-select"
                    value={selectedStudyNote?.id ?? ''}
                    onChange={(e) => setSelectedStudyNoteId(e.target.value || null)}
                    className="
                      w-full px-3 py-2 rounded-lg border text-sm
                      bg-[#FCFBF8] dark:bg-[#1E2024]
                      text-[#1F2328] dark:text-[#E8E6E1]
                      border-[#DDD8CD] dark:border-[#34373D]
                      focus:outline-none focus:ring-2 focus:ring-[#2F5D9E] dark:focus:ring-[#A6C0E8] focus:border-transparent
                    "
                  >
                    {studyOptions.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>
              </AIFeatureCard>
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

      {explainingNote && (
        <ExplainModal
          note={explainingNote}
          onClose={() => setExplainingNote(null)}
        />
      )}

      {flashcardsNote && (
        <FlashcardsModal
          note={flashcardsNote}
          onClose={() => setFlashcardsNote(null)}
        />
      )}

      {quizNote && (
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
