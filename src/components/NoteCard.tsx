/**
 * Single note card displayed in the grid.
 */
import { Pin, Pencil, Trash2, Tag } from 'lucide-react';
import type { Note, Subject } from '../types';
import { COLOR_MAP } from '../lib/colors';

type NoteCardProps = {
  note: Note;
  subject: Subject | undefined;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePin: () => void;
};

function formatDate(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function NoteCard({ note, subject, onEdit, onDelete, onTogglePin }: NoteCardProps) {
  const colors = subject ? COLOR_MAP[subject.color] : null;

  const preview = note.content
    .split('\n')
    .filter((l) => l.trim())
    .slice(0, 3)
    .join(' · ')
    .slice(0, 180);

  return (
    <article
      className={`
        group relative flex flex-col
        rounded-xl border p-4 gap-3
        bg-white dark:bg-gray-900
        border-gray-200 dark:border-gray-800
        hover:border-gray-300 dark:hover:border-gray-700
        hover:shadow-md dark:hover:shadow-black/40
        transition-all duration-200
        ${note.isPinned ? 'ring-2 ring-violet-500/30' : ''}
      `}
    >
      {/* Pin badge */}
      {note.isPinned && (
        <span
          aria-label="Pinned"
          className="absolute top-3 right-3 text-violet-500"
        >
          <Pin size={13} />
        </span>
      )}

      {/* Subject chip */}
      {subject && (
        <div className={`inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full text-xs font-medium ${colors?.badge}`}>
          <span aria-hidden="true">{subject.icon}</span>
          {subject.name}
        </div>
      )}

      {/* Title */}
      <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-snug line-clamp-2 pr-5">
        {note.title}
      </h3>

      {/* Preview */}
      {preview && (
        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-3 leading-relaxed flex-1">
          {preview}
        </p>
      )}

      {/* Tags */}
      {note.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-auto">
          {note.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
            >
              <Tag size={9} />
              {tag}
            </span>
          ))}
          {note.tags.length > 4 && (
            <span className="text-xs text-gray-400">+{note.tags.length - 4}</span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-100 dark:border-gray-800">
        <time
          dateTime={new Date(note.updatedAt).toISOString()}
          className="text-xs text-gray-400 dark:text-gray-600"
        >
          {formatDate(note.updatedAt)}
        </time>

        {/* Action buttons — visible on hover / focus */}
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
          <button
            onClick={onTogglePin}
            aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
            title={note.isPinned ? 'Unpin' : 'Pin to top'}
            className={`
              p-1.5 rounded-lg transition-colors text-xs
              ${
                note.isPinned
                  ? 'text-violet-600 bg-violet-50 dark:bg-violet-950/40'
                  : 'text-gray-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/40'
              }
            `}
          >
            <Pin size={13} />
          </button>
          <button
            onClick={onEdit}
            aria-label="Edit note"
            title="Edit"
            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
          >
            <Pencil size={13} />
          </button>
          <button
            onClick={onDelete}
            aria-label="Delete note"
            title="Delete"
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}
