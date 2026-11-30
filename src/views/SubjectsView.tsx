/**
 * Subjects management view.
 */
import { useState } from 'react';
import { Plus, Pencil, Trash2, FileText, FolderOpen } from 'lucide-react';
import { Modal } from '../components/Modal';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { ThemeTogglePopover } from '../components/ThemeTogglePopover';
import { COLOR_MAP, COLOR_OPTIONS, SUBJECT_ICONS } from '../lib/colors';
import type { Subject, SubjectColor } from '../types';

type SubjectsViewProps = {
  subjects: Subject[];
  noteCounts: Record<string, number>;
  onCreateSubject: (name: string, color: SubjectColor, icon: string) => void;
  onUpdateSubject: (id: string, changes: Partial<Pick<Subject, 'name' | 'color' | 'icon'>>) => void;
  onDeleteSubject: (id: string) => void;
  onSelectSubject: (id: string) => void;
};

type SubjectFormState = {
  name: string;
  color: SubjectColor;
  icon: string;
};

function SubjectForm({
  initial,
  onSave,
  onClose,
}: {
  initial?: SubjectFormState;
  onSave: (data: SubjectFormState) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState<SubjectColor>(initial?.color ?? 'violet');
  const [icon, setIcon] = useState(initial?.icon ?? '📚');
  const [nameError, setNameError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setNameError('Name is required'); return; }
    onSave({ name: name.trim(), color, icon });
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
      <div>
        <label htmlFor="subj-name" className="block text-sm font-medium text-[#1F2328] dark:text-[#E8E6E1] mb-1">
          Subject name <span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <input
          id="subj-name"
          type="text"
          value={name}
          onChange={(e) => { setName(e.target.value); setNameError(''); }}
          placeholder="e.g. Mathematics"
          className="
            w-full px-3 py-2.5 rounded-lg border text-sm
            bg-[#FCFBF8] dark:bg-[#1E2024] text-[#1F2328] dark:text-[#E8E6E1]
            placeholder-[#8C929A] dark:placeholder-[#60656C]
            border-[#DDD8CD] dark:border-[#34373D]
            focus:outline-none focus:ring-2 focus:ring-[#1F3A5F] dark:focus:ring-[#8FB0E0] focus:border-transparent
          "
        />
        {nameError && <p className="mt-1 text-xs text-red-500">{nameError}</p>}
      </div>

      {/* Icon picker */}
      <div>
        <label className="block text-sm font-medium text-[#1F2328] dark:text-[#E8E6E1] mb-2">Icon</label>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_ICONS.map((ic) => (
            <button
              key={ic}
              type="button"
              onClick={() => setIcon(ic)}
              className={`
                w-9 h-9 rounded-lg text-lg flex items-center justify-center transition-all
                ${icon === ic
                  ? 'ring-2 ring-[#1F3A5F] dark:ring-[#8FB0E0] bg-[#E1E6ED] dark:bg-[#283345]'
                  : 'bg-[#F2EFE9] dark:bg-[#282A2F] text-[#1F2328] dark:text-[#E8E6E1] hover:bg-[#EBE7DF] dark:hover:bg-[#34373D]'}
              `}
              aria-label={ic}
              aria-pressed={icon === ic}
            >
              {ic}
            </button>
          ))}
        </div>
      </div>

      {/* Color picker */}
      <div>
        <label className="block text-sm font-medium text-[#1F2328] dark:text-[#E8E6E1] mb-2">Color</label>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setColor(opt.value)}
              aria-label={opt.label}
              aria-pressed={color === opt.value}
              className={`
                w-7 h-7 rounded-full ${opt.swatch} transition-all
                ${color === opt.value ? 'ring-2 ring-offset-2 ring-[#1F3A5F] dark:ring-[#8FB0E0] scale-110' : 'hover:scale-105'}
              `}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-2 justify-end pt-2 border-t border-[#DDD8CD] dark:border-[#34373D]">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium rounded-lg border border-[#DDD8CD] dark:border-[#34373D] text-[#4B5563] dark:text-[#9BA1A6] hover:bg-[#F2EFE9] dark:hover:bg-[#282A2F] transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium rounded-lg bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] transition-colors"
        >
          {initial ? 'Save Changes' : 'Create Subject'}
        </button>
      </div>
    </form>
  );
}

export function SubjectsView({
  subjects,
  noteCounts,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
  onSelectSubject,
}: SubjectsViewProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="shrink-0 z-10 bg-[#F7F5F0] dark:bg-[#16171A] border-b border-[#DDD8CD] dark:border-[#34373D] px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1]">Subjects</h1>
            <p className="text-xs text-[#6B7280] dark:text-[#9BA1A6] mt-0.5">
              {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeTogglePopover />
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] transition-colors"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">New Subject</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-4 sm:p-6 pb-6 sm:pb-8">
        {subjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#F2EFE9] dark:bg-[#282A2F] flex items-center justify-center mb-4">
              <FolderOpen size={28} className="text-[#8C929A] dark:text-[#60656C]" />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base mb-1">No subjects yet</h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9BA1A6] max-w-xs mb-4">
              Organise your notes by creating subject folders.
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] text-sm font-medium transition-colors"
            >
              <Plus size={16} />
              Create a subject
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.map((subject) => {
              const colors = COLOR_MAP[subject.color];
              const count = noteCounts[subject.id] ?? 0;

              return (
                <div
                  key={subject.id}
                  className={`
                    group relative flex flex-col gap-3 p-4 rounded-xl border
                    ${colors.bg} ${colors.border}
                    hover:shadow-md dark:hover:shadow-black/40
                    transition-all duration-200
                  `}
                >
                  <div className="flex items-start justify-between">
                    <button
                      onClick={() => onSelectSubject(subject.id)}
                      className="flex items-center gap-3"
                    >
                      <span className="text-2xl" aria-hidden="true">{subject.icon}</span>
                      <div className="text-left">
                        <h3 className={`font-semibold text-sm ${colors.text}`}>{subject.name}</h3>
                        <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
                          <FileText size={11} />
                          {count} {count === 1 ? 'note' : 'notes'}
                        </p>
                      </div>
                    </button>

                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                      <button
                        onClick={() => setEditingSubject(subject)}
                        aria-label={`Edit ${subject.name}`}
                        className="p-1.5 rounded-lg text-[#8C929A] dark:text-[#60656C] hover:text-[#1F3A5F] dark:hover:text-[#8FB0E0] hover:bg-[#FCFBF8] dark:hover:bg-[#1E2024] transition-colors"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => setDeletingSubject(subject)}
                        aria-label={`Delete ${subject.name}`}
                        className="p-1.5 rounded-lg text-[#8C929A] dark:text-[#60656C] hover:text-red-600 hover:bg-[#FCFBF8] dark:hover:bg-[#1E2024] transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => onSelectSubject(subject.id)}
                    className={`
                      text-xs font-medium px-3 py-1.5 rounded-lg self-start
                      ${colors.badge}
                      transition-opacity hover:opacity-80
                    `}
                  >
                    View notes →
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreate && (
        <Modal title="New Subject" onClose={() => setShowCreate(false)} size="sm">
          <SubjectForm
            onSave={(data) => onCreateSubject(data.name, data.color, data.icon)}
            onClose={() => setShowCreate(false)}
          />
        </Modal>
      )}

      {editingSubject && (
        <Modal title="Edit Subject" onClose={() => setEditingSubject(null)} size="sm">
          <SubjectForm
            initial={editingSubject}
            onSave={(data) => onUpdateSubject(editingSubject.id, data)}
            onClose={() => setEditingSubject(null)}
          />
        </Modal>
      )}

      {deletingSubject && (
        <ConfirmDelete
          title={deletingSubject.name}
          onConfirm={() => onDeleteSubject(deletingSubject.id)}
          onClose={() => setDeletingSubject(null)}
        />
      )}
    </div>
  );
}
