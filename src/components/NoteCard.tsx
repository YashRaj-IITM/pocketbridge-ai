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
  isSelectedForStudy?: boolean;
  onSelectForStudy?: () => void;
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

export function NoteCard({
  note,
  subject,
  onEdit,
  onDelete,
  onTogglePin,
  isSelectedForStudy,
  onSelectForStudy,
}: NoteCardProps) {
  const colors = subject ? COLOR_MAP[subject.color] : null;

  const preview = note.content
    .split('\n')
    .filter((l) => l.trim())
    .slice(0, 3)
    .join(' · ')
    .slice(0, 180);

  return (
    <article
      tabIndex={onSelectForStudy ? 0 : undefined}
      role={onSelectForStudy ? 'button' : undefined}
      aria-pressed={onSelectForStudy ? isSelectedForStudy : undefined}
      onClick={onSelectForStudy}
      onKeyDown={(e) => {
        if (!onSelectForStudy) return;
        if (e.key === 'Enter' || e.key === ' ') {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          onSelectForStudy();
        }
      }}
      className={`
        group relative flex flex-col
        rounded-xl border p-4 sm:p-5 gap-3
        bg-white dark:bg-gray-900
        transition-all duration-200
        focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
        ${onSelectForStudy ? 'cursor-pointer' : ''}
        ${
          isSelectedForStudy
            ? 'border-indigo-400 dark:border-indigo-600 ring-2 ring-indigo-500/25 shadow-sm bg-gradient-to-b from-indigo-50/30 to-white dark:from-indigo-950/20 dark:to-gray-900'
            : 'border-slate-200/90 dark:border-gray-800 hover:border-slate-300 dark:hover:border-gray-700 hover:shadow-sm dark:hover:shadow-black/30'
        }
      `}
    >
      {/* Top right badges: Pin + Study Selection Indicator */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        {isSelectedForStudy && (
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200/70 dark:border-indigo-800/60">
            Active Study
          </span>
        )}
        {note.isPinned && (
          <span
            aria-label="Pinned note"
            title="Pinned to top"
            className="text-indigo-600 dark:text-indigo-400 p-1"
          >
            <Pin size={13} className="fill-indigo-600/20" />
          </span>
        )}
      </div>

      {/* Subject chip */}
      {subject && (
        <div className={`inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full text-xs font-medium ${colors?.badge}`}>
          <span aria-hidden="true">{subject.icon}</span>
          {subject.name}
        </div>
      )}

      {/* Title */}
      <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base leading-snug line-clamp-2 pr-6">
        {note.title}
      </h3>

      {/* Preview */}
      {preview && (
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed flex-1">
          {preview}
        </p>
      )}

      {/* Tags */}
      {note.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-auto pt-1">
          {note.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-slate-400 border border-slate-200/60 dark:border-gray-700/60"
            >
              <Tag size={9} />
              {tag}
            </span>
          ))}
          {note.tags.length > 4 && (
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
              +{note.tags.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-2.5 border-t border-slate-100 dark:border-gray-800">
        <time
          dateTime={new Date(note.updatedAt).toISOString()}
          className="text-xs text-slate-500 dark:text-slate-500 font-medium"
        >
          {formatDate(note.updatedAt)}
        </time>

        {/* Action buttons */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
        >
          <button
            type="button"
            onClick={onTogglePin}
            aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
            title={note.isPinned ? 'Unpin' : 'Pin to top'}
            className={`
              min-w-[32px] min-h-[32px] p-1.5 rounded-lg transition-colors text-xs flex items-center justify-center
              focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
              ${
                note.isPinned
                  ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40'
                  : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
              }
            `}
          >
            <Pin size={13} />
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label="Edit note"
            title="Edit note"
            className="min-w-[32px] min-h-[32px] p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete note"
            title="Delete note"
            className="min-w-[32px] min-h-[32px] p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}
