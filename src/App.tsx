/**
 * PocketBridge AI — Root Application
 *
 * Architecture:
 *  - All note/subject state lives here (single source of truth)
 *  - Storage is localStorage; swap in Firebase Firestore or IndexedDB when online sync is ready
 *  - AI features are intentional placeholders: disabled until Firebase AI Logic integration lands
 *  - No hardcoded secrets, no network calls in this phase
 */
import { useState, useEffect, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { ErrorBanner } from './components/ErrorBanner';
import { ExplainModal } from './components/ExplainModal';
import { FlashcardsModal } from './components/FlashcardsModal';
import { QuizModal } from './components/QuizModal';
import { NotesView } from './views/NotesView';
import { SubjectsView } from './views/SubjectsView';
import { SearchView } from './views/SearchView';
import { SettingsView } from './views/SettingsView';
import { useNotes } from './hooks/useNotes';
import { useSubjects } from './hooks/useSubjects';
import { useTheme } from './hooks/useTheme';
import { buildDefaultSubjects, buildWelcomeNote } from './lib/defaultData';
import { saveNotes, saveSubjects, getNotes, getSubjects } from './lib/storage';
import {
  resolveSidebarStudyToolAction,
  type StudyToolType,
  type SidebarStudyModal,
} from './lib/sidebarStudyTools';
import type { View } from './types';

export default function App() {
  useTheme();
  const {
    notes,
    error: noteError,
    isLoading,
    clearError: clearNoteError,
    createNote,
    updateNote,
    deleteNote,
    togglePin,
    importNotes,
  } = useNotes();

  const {
    subjects,
    error: subjectError,
    clearError: clearSubjectError,
    createSubject,
    updateSubject,
    deleteSubject,
    importSubjects,
  } = useSubjects();

  const [view, setView] = useState<View>('notes');
  const [filterSubjectId, setFilterSubjectId] = useState<string | null>(null);
  const [activeStudyNoteId, setActiveStudyNoteId] = useState<string | null>(null);
  const [activeStudyModal, setActiveStudyModal] = useState<SidebarStudyModal | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // ── Track online status ────────────────────────────────────────────────
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // ── Seed default data on first launch ─────────────────────────────────
  // Runs once synchronously after mount; storage is already loaded.
  useEffect(() => {
    const storedNotes = getNotes();
    const storedSubjects = getSubjects();
    const hasData =
      (storedNotes.ok && storedNotes.data.length > 0) ||
      (storedSubjects.ok && storedSubjects.data.length > 0);

    if (!hasData) {
      const defaultSubjects = buildDefaultSubjects();
      const welcomeNote = buildWelcomeNote(defaultSubjects[3].id); // Literature
      importSubjects(defaultSubjects);
      importNotes([welcomeNote]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Note counts per subject ────────────────────────────────────────────
  const noteCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const note of notes) {
      if (note.subjectId) {
        map[note.subjectId] = (map[note.subjectId] ?? 0) + 1;
      }
    }
    return map;
  }, [notes]);

  // ── Clear all data ─────────────────────────────────────────────────────
  function handleClearAll() {
    saveNotes([]);
    saveSubjects([]);
    window.location.reload();
  }

  // ── Subject selection → Notes view ─────────────────────────────────────
  function handleSelectSubject(id: string) {
    setFilterSubjectId(id);
    setView('notes');
  }

  // ── Notes from a deleted subject become unassigned ─────────────────────
  function handleDeleteSubject(id: string) {
    deleteSubject(id);
    // Orphan notes remain; just clear the filter
    if (filterSubjectId === id) setFilterSubjectId(null);
  }

  // ── Jump to AI Study Tool across any view ────────────────────────────
  function handleSelectAITool(toolType: StudyToolType) {
    const result = resolveSidebarStudyToolAction({
      toolType,
      currentView: view,
      notes,
      selectedNoteId: activeStudyNoteId,
      filterSubjectId,
    });

    if (result.clearFilter && filterSubjectId !== null) {
      setFilterSubjectId(null);
    }
    if (view !== result.targetView) {
      setView(result.targetView);
    }
    if (result.modal) {
      setActiveStudyModal(result.modal);
    }
  }

  // ── View switching resets subject filter ──────────────────────────────
  function handleNavigate(v: View) {
    if (v === 'notes') setFilterSubjectId(null);
    setView(v);
  }

  const error = noteError ?? subjectError;
  const clearError = noteError ? clearNoteError : clearSubjectError;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] dark:bg-[#16171A] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#1F3A5F] dark:border-[#8FB0E0] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading your notes…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] dark:bg-[#16171A] text-[#1F2328] dark:text-[#E8E6E1] flex">
      {/* Desktop sidebar */}
      <Sidebar
        view={view}
        onNavigate={handleNavigate}
        noteCount={notes.length}
        isOnline={isOnline}
        onSelectAITool={handleSelectAITool}
      />

      {/* Main content */}
      <main className="flex-1 flex flex-col min-h-screen md:min-h-0 overflow-hidden">
        {error && <ErrorBanner message={error} onDismiss={clearError} />}

        {view === 'notes' && (
          <NotesView
            notes={notes}
            subjects={subjects}
            filterSubjectId={filterSubjectId}
            onNavigateSearch={() => setView('search')}
            onCreateNote={createNote}
            onUpdateNote={updateNote}
            onDeleteNote={deleteNote}
            onTogglePin={togglePin}
            activeStudyNoteId={activeStudyNoteId}
            onSelectStudyNote={setActiveStudyNoteId}
            onOpenStudyModal={setActiveStudyModal}
          />
        )}

        {view === 'subjects' && (
          <SubjectsView
            subjects={subjects}
            noteCounts={noteCounts}
            onCreateSubject={createSubject}
            onUpdateSubject={updateSubject}
            onDeleteSubject={handleDeleteSubject}
            onSelectSubject={handleSelectSubject}
          />
        )}

        {view === 'search' && (
          <SearchView
            notes={notes}
            subjects={subjects}
            onUpdateNote={updateNote}
            onDeleteNote={deleteNote}
            onTogglePin={togglePin}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            notes={notes}
            subjects={subjects}
            onClearAll={handleClearAll}
          />
        )}
      </main>

      {/* Mobile bottom nav — adds 64px of padding */}
      <MobileNav view={view} onNavigate={handleNavigate} />

      {/* Spacer for mobile nav on small screens */}
      <div className="md:hidden h-16" aria-hidden="true" />

      {/* Global study modals triggered from any view via sidebar or active workspace */}
      {activeStudyModal?.type === 'explain' && (
        <ExplainModal
          note={activeStudyModal.note}
          onClose={() => setActiveStudyModal(null)}
        />
      )}

      {activeStudyModal?.type === 'flashcards' && (
        <FlashcardsModal
          note={activeStudyModal.note}
          onClose={() => setActiveStudyModal(null)}
        />
      )}

      {activeStudyModal?.type === 'quiz' && (
        <QuizModal
          note={activeStudyModal.note}
          initialMode={activeStudyModal.mode ?? 'normal'}
          onClose={() => setActiveStudyModal(null)}
        />
      )}
    </div>
  );
}
