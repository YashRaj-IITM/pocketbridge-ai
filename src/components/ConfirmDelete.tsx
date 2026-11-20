/**
 * Delete confirmation dialog.
 */
import { Trash2 } from 'lucide-react';
import { Modal } from './Modal';

type ConfirmDeleteProps = {
  title: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDelete({ title, onConfirm, onClose }: ConfirmDeleteProps) {
  return (
    <Modal title="Delete Note" onClose={onClose} size="sm">
      <div className="p-6 space-y-4">
        <div className="flex gap-3 items-start">
          <div className="shrink-0 w-9 h-9 rounded-full bg-red-100 dark:bg-red-950/40 flex items-center justify-center">
            <Trash2 size={16} className="text-red-600 dark:text-red-400" />
          </div>
          <div>
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-gray-900 dark:text-white">"{title}"</span>?
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
              This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => { onConfirm(); onClose(); }}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </Modal>
  );
}
