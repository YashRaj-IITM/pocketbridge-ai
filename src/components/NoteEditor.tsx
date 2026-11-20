/**
 * Note editor modal — create or edit a note.
 */
import { useState, useRef } from 'react';
import { Pin, Tag, X } from 'lucide-react';
import { Modal } from './Modal';
import type { Note, Subject } from '../types';

type NoteEditorProps = {
  note?: Note;
  subjects: Subject[];
  defaultSubjectId?: string | null;
  onSave: (data: Pick<Note, 'title' | 'content' | 'subjectId' | 'tags' | 'isPinned'>) => void;
  onClose: () => void;
};

export function NoteEditor({ note, subjects, defaultSubjectId, onSave, onClose }: NoteEditorProps) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [subjectId, setSubjectId] = useState<string | null>(
    note?.subjectId ?? defaultSubjectId ?? null
  );
  const [isPinned, setIsPinned] = useState(note?.isPinned ?? false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(note?.tags ?? []);
  const [titleError, setTitleError] = useState('');

  const tagInputRef = useRef<HTMLInputElement>(null);

  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    } else if (e.key === 'Backspace' && tagInput === '' && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  }

  function addTag() {
    const t = tagInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (t && !tags.includes(t)) {
      setTags([...tags, t]);
    }
    setTagInput('');
  }

  function removeTag(tag: string) {
    setTags(tags.filter((t) => t !== tag));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError('Title is required');
      return;
    }
    onSave({ title: title.trim(), content: content.trim(), subjectId, tags, isPinned });
    onClose();
  }

  return (
    <Modal title={note ? 'Edit Note' : 'New Note'} onClose={onClose} size="lg">
      <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
        {/* Title */}
        <div>
          <label htmlFor="note-title" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Title <span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <input
            id="note-title"
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setTitleError(''); }}
            placeholder="Note title…"
            aria-invalid={!!titleError}
            aria-describedby={titleError ? 'title-error' : undefined}
            className="
              w-full px-3 py-2.5 rounded-lg border text-sm
              bg-white dark:bg-gray-800
              text-gray-900 dark:text-white
              placeholder-gray-400 dark:placeholder-gray-600
              border-gray-300 dark:border-gray-700
              focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent
              aria-[invalid=true]:border-red-400
            "
          />
          {titleError && (
            <p id="title-error" className="mt-1 text-xs text-red-500" role="alert">
              {titleError}
            </p>
          )}
        </div>

        {/* Subject */}
        <div>
          <label htmlFor="note-subject" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Subject
          </label>
          <select
            id="note-subject"
            value={subjectId ?? ''}
            onChange={(e) => setSubjectId(e.target.value || null)}
            className="
              w-full px-3 py-2.5 rounded-lg border text-sm
              bg-white dark:bg-gray-800
              text-gray-900 dark:text-white
              border-gray-300 dark:border-gray-700
              focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent
            "
          >
            <option value="">— No subject —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Content */}
        <div>
          <label htmlFor="note-content" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Content
          </label>
          <textarea
            id="note-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your notes here…"
            rows={10}
            className="
              w-full px-3 py-2.5 rounded-lg border text-sm font-mono leading-relaxed resize-y
              bg-white dark:bg-gray-800
              text-gray-900 dark:text-white
              placeholder-gray-400 dark:placeholder-gray-600
              border-gray-300 dark:border-gray-700
              focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent
            "
          />
        </div>

        {/* Tags */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Tags
          </label>
          <div
            className="
              flex flex-wrap gap-1.5 items-center min-h-[42px] px-3 py-2 rounded-lg border
              bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700
              cursor-text focus-within:ring-2 focus-within:ring-violet-500 focus-within:border-transparent
            "
            onClick={() => tagInputRef.current?.focus()}
          >
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-violet-100 dark:bg-violet-900/40 text-violet-800 dark:text-violet-200"
              >
                <Tag size={10} />
                {tag}
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
                  aria-label={`Remove tag ${tag}`}
                  className="hover:text-red-500 transition-colors"
                >
                  <X size={10} />
                </button>
              </span>
            ))}
            <input
              ref={tagInputRef}
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={addTag}
              placeholder={tags.length === 0 ? 'Add tags (press Enter)…' : ''}
              className="flex-1 min-w-20 text-sm bg-transparent outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600"
            />
          </div>
          <p className="mt-1 text-xs text-gray-400">Press Enter or comma to add a tag</p>
        </div>

        {/* Pin toggle + actions */}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
          <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="rounded accent-violet-600"
            />
            <Pin size={14} />
            Pin to top
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="
                px-4 py-2 text-sm font-medium rounded-lg
                text-gray-700 dark:text-gray-300
                hover:bg-gray-100 dark:hover:bg-gray-800
                transition-colors
              "
            >
              Cancel
            </button>
            <button
              type="submit"
              className="
                px-4 py-2 text-sm font-medium rounded-lg
                bg-violet-600 hover:bg-violet-700 text-white
                transition-colors
              "
            >
              {note ? 'Save Changes' : 'Create Note'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
