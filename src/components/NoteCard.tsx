/**
 * Single note card displayed in the grid.
 */
import { Pin, Pencil, Trash2, Tag } from 'lucide-react';
import type { Note, Subject } from '../types';
import { COLOR_MAP } from '../lib/colors';
import { formatNotePreview } from '../lib/formatNotePreview';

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

  const preview = formatNotePreview(note.content, 140);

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
        bg-[#FCFBF8] dark:bg-[#1E2024]
        transition-all duration-200
        focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
        ${onSelectForStudy ? 'cursor-pointer' : ''}
        ${
          isSelectedForStudy
            ? 'border-l-4 border-l-[#1F3A5F] dark:border-l-[#8FB0E0] border-[#DDD8CD] dark:border-[#34373D] bg-[#F0EDE5]/70 dark:bg-[#25282D]/80 shadow-2xs'
            : 'border-[#DDD8CD] dark:border-[#34373D] hover:border-slate-400 dark:hover:border-slate-500 hover:shadow-2xs'
        }
      `}
    >
      {/* Top right badges: Pin + Study Selection Indicator */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        {isSelectedForStudy && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-[#1F3A5F] dark:text-[#8FB0E0] bg-[#E1E6ED] dark:bg-[#283345] px-2 py-0.5 rounded-md border border-[#1F3A5F]/20 dark:border-[#8FB0E0]/30 shadow-2xs">
            Active Study
          </span>
        )}
        {note.isPinned && (
          <span
            aria-label="Pinned note"
            title="Pinned to top"
            className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-[#1F3A5F] dark:text-[#8FB0E0] bg-[#F0EDE5] dark:bg-[#25282D] px-1.5 py-0.5 rounded-md border border-[#DDD8CD] dark:border-[#34373D]"
          >
            <Pin size={11} className="fill-[#1F3A5F]/20 dark:fill-[#8FB0E0]/20" aria-hidden="true" />
            <span className="hidden sm:inline">Pinned</span>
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
      <h3 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base leading-snug line-clamp-2 pr-16">
        {note.title}
      </h3>

      {/* Preview */}
      {preview && (
        <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#B4B8BF] line-clamp-3 leading-relaxed flex-1">
          {preview}
        </p>
      )}

      {/* Tags */}
      {note.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-auto pt-1">
          {note.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-[#F0EDE5] dark:bg-[#25282D] text-[#4B5563] dark:text-[#B4B8BF] border border-[#DDD8CD] dark:border-[#34373D]"
            >
              <Tag size={9} />
              {tag}
            </span>
          ))}
          {note.tags.length > 4 && (
            <span className="text-[11px] text-[#4B5563] dark:text-[#B4B8BF] font-medium">
              +{note.tags.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-2.5 border-t border-[#DDD8CD]/80 dark:border-[#34373D]/80">
        <time
          dateTime={new Date(note.updatedAt).toISOString()}
          className="text-xs text-[#4B5563] dark:text-[#B4B8BF] font-mono tabular-nums"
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
              min-w-[34px] min-h-[34px] p-1.5 rounded-lg transition-colors text-xs flex items-center justify-center
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
              ${
                note.isPinned
                  ? 'text-[#1F3A5F] bg-[#E1E6ED] dark:text-[#8FB0E0] dark:bg-[#283345]'
                  : 'text-[#4B5563] hover:text-[#1F3A5F] hover:bg-[#F0EDE5] dark:text-[#B4B8BF] dark:hover:text-[#8FB0E0] dark:hover:bg-[#25282D]'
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
            className="min-w-[34px] min-h-[34px] p-1.5 rounded-lg text-[#4B5563] hover:text-[#1F3A5F] hover:bg-[#F0EDE5] dark:text-[#B4B8BF] dark:hover:text-[#8FB0E0] dark:hover:bg-[#25282D] transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]"
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete note"
            title="Delete note"
            className="min-w-[34px] min-h-[34px] p-1.5 rounded-lg text-[#4B5563] hover:text-rose-600 hover:bg-rose-50 dark:text-[#B4B8BF] dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}
