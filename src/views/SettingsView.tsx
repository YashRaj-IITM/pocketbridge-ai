
/**
 * Settings view — storage info, data management,
 * AI diagnostics, and project info.
 */
import {
  Trash2,
  Download,
  Info,
  Shield,
  Database,
  Cpu,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { useState } from 'react';
import type { Note, Subject } from '../types';
import {
  useAIDiagnostics,
  type DiagnosticStatus,
} from '../hooks/useAIDiagnostics';
import { initializeDeviceModel } from '../lib/hybridAI';

type SettingsViewProps = {
  notes: Note[];
  subjects: Subject[];
  onClearAll: () => void;
};

const STATUS_LABELS = {
  idle: 'Not checked yet',
  checking: 'Checking...',
  'api-not-supported': 'API not supported',
  available: 'On-device AI ready',
  downloadable: 'Model available for download',
  downloading: 'Model download in progress',
  unavailable: 'On-device AI unavailable',
  error: 'Diagnostic error',
} satisfies Record<DiagnosticStatus, string>;

function storageEstimate(
  notes: Note[],
  subjects: Subject[]
): string {
  try {
    const bytes =
      new Blob([JSON.stringify(notes)]).size +
      new Blob([JSON.stringify(subjects)]).size;

    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024)
      return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  } catch {
    return 'Unknown';
  }
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsView({
  notes,
  subjects,
  onClearAll,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const size = storageEstimate(notes, subjects);
  const { result, check } = useAIDiagnostics();

  const isChecking = result.status === 'checking';

  const [initStatus, setInitStatus] = useState<
    'idle' | 'initializing' | 'downloading' | 'success' | 'error'
  >('idle');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [initErrorMessage, setInitErrorMessage] = useState<string | null>(null);

  const isInitializing = initStatus === 'initializing' || initStatus === 'downloading';

  async function handlePrewarmModel() {
    if (isInitializing) return;
    setInitStatus('initializing');
    setDownloadProgress(null);
    setInitErrorMessage(null);

    try {
      const ok = await initializeDeviceModel((progress: number) => {
        setInitStatus('downloading');
        setDownloadProgress(Math.round(progress * 100));
      });

      if (!ok) {
        setInitStatus('error');
        setInitErrorMessage(
          'Firebase AI Logic is not configured. Add Firebase credentials to .env.local to prepare the model.',
        );
      } else {
        setInitStatus('success');
      }
    } catch (err) {
      setInitStatus('error');
      setInitErrorMessage(
        err instanceof Error ? err.message : 'Failed to initialize on-device model.',
      );
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 px-6 py-4">
        <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
          Settings
        </h1>
      </div>

      <div className="p-6 max-w-2xl space-y-6">
        {/* Storage info */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center">
              <Database
                size={16}
                className="text-blue-600 dark:text-blue-400"
              />
            </div>
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm">
              Local Storage
            </h2>
          </div>

          <dl className="grid grid-cols-3 gap-4 text-center">
            {[
              { label: 'Notes', value: notes.length },
              { label: 'Subjects', value: subjects.length },
              { label: 'Size', value: size },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800"
              >
                <dt className="text-xs text-gray-500 dark:text-gray-400">
                  {item.label}
                </dt>
                <dd className="font-semibold text-gray-900 dark:text-white mt-1">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <p className="text-xs text-gray-400 dark:text-gray-600 mt-3">
            All data is stored locally in your browser.
            No account required.
          </p>
        </section>

        {/* Export */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center">
              <Download
                size={16}
                className="text-emerald-600 dark:text-emerald-400"
              />
            </div>
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm">
              Export Data
            </h2>
          </div>

          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Download your notes and subjects as JSON files
            for backup or transfer.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                downloadJson(notes, 'pocketbridge-notes.json')
              }
              disabled={notes.length === 0}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
            >
              <Download size={14} />
              Export Notes
            </button>

            <button
              onClick={() =>
                downloadJson(subjects, 'pocketbridge-subjects.json')
              }
              disabled={subjects.length === 0}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download size={14} />
              Export Subjects
            </button>
          </div>
        </section>

        {/* AI Diagnostics */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-violet-50 dark:bg-violet-950/40 flex items-center justify-center">
              <Cpu
                size={16}
                className="text-violet-600 dark:text-violet-400"
              />
            </div>
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm">
              AI Diagnostics
            </h2>
          </div>

          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Check whether Chrome supports on-device AI
            on this device. This check does not download
            a model or send your notes to a server.
          </p>

          <button
            type="button"
            onClick={() => void check()}
            disabled={isChecking}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
          >
            <RefreshCw
              size={14}
              className={isChecking ? 'animate-spin' : ''}
            />
            {isChecking
              ? 'Checking...'
              : 'Check AI Availability'}
          </button>

          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-lg bg-gray-50 dark:bg-gray-800 p-4 space-y-3"
          >
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Status
              </p>
              <p className="text-sm font-semibold text-gray-900 dark:text-white mt-1">
                {STATUS_LABELS[result.status]}
              </p>
            </div>

            {result.rawValue !== null && (
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Raw API response
                </p>
                <code className="text-sm text-gray-800 dark:text-gray-200 break-all">
                  {result.rawValue}
                </code>
              </div>
            )}

            {result.checkedAt !== null && (
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Last checked
                </p>
                <p className="text-sm text-gray-800 dark:text-gray-200">
                  {result.checkedAt}
                </p>
              </div>
            )}

            {result.errorMessage !== null && (
              <div>
                <p className="text-xs text-red-600 dark:text-red-400">
                  Error
                </p>
                <p className="text-sm text-red-700 dark:text-red-300 break-words">
                  {result.errorMessage}
                </p>
              </div>
            )}
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
            A successful availability check does not
            automatically enable PocketBridge AI features.
          </p>

          {/* On-device model preparation via Firebase AI Logic */}
          <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-800">
            <h3 className="font-medium text-gray-900 dark:text-white text-sm mb-1">
              On-Device Model Preparation
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              Pre-warm Chrome's Gemini Nano through Firebase AI Logic. This prepares the local model for offline use following an explicit user gesture. It will never download automatically in the background.
            </p>

            <button
              type="button"
              onClick={() => void handlePrewarmModel()}
              disabled={isInitializing}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-800 dark:text-gray-200 transition-colors"
            >
              <Cpu
                size={14}
                className={isInitializing ? 'animate-pulse text-violet-600 dark:text-violet-400' : ''}
              />
              {initStatus === 'initializing'
                ? 'Connecting to Firebase...'
                : initStatus === 'downloading'
                  ? `Downloading model (${downloadProgress ?? 0}%)…`
                  : 'Prepare On-Device Model'}
            </button>

            {initStatus !== 'idle' && (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 rounded-lg bg-gray-50 dark:bg-gray-800 p-3 text-xs space-y-1.5"
              >
                {initStatus === 'initializing' && (
                  <p className="text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                    <Loader2 size={12} className="animate-spin text-violet-500" />
                    Connecting to Firebase AI Logic and checking device model status…
                  </p>
                )}
                {initStatus === 'downloading' && (
                  <div>
                    <p className="text-gray-600 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin text-violet-500" />
                      Downloading on-device model ({downloadProgress ?? 0}%)…
                    </p>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-violet-600 h-1.5 rounded-full transition-all duration-300"
                        style={{ width: `${downloadProgress ?? 0}%` }}
                      />
                    </div>
                  </div>
                )}
                {initStatus === 'success' && (
                  <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                    ✓ On-device model initialized and ready for hybrid inference.
                  </p>
                )}
                {initStatus === 'error' && (
                  <p className="text-red-700 dark:text-red-400">
                    ✕ {initErrorMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Privacy */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-violet-50 dark:bg-violet-950/40 flex items-center justify-center">
              <Shield
                size={16}
                className="text-violet-600 dark:text-violet-400"
              />
            </div>
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm">
              Privacy &amp; Data Handling
            </h2>
          </div>

          <div className="text-sm text-gray-600 dark:text-gray-400 space-y-2.5 leading-relaxed">
            <p>
              Your notes and subjects are stored locally on your device in{' '}
              <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-gray-800 dark:text-gray-200">
                localStorage
              </code>.
            </p>
            <p>
              AI learning tools (Explain, Flashcards, Quiz) use genuine hybrid inference and prefer on-device processing via Chrome&apos;s Gemini Nano whenever supported and available.
            </p>
            <p>
              When on-device AI is unsupported, unavailable, or un-downloaded, selected note content is automatically sent to Google&apos;s cloud AI (Gemini) through Firebase AI Logic to complete your request.
            </p>
            <p>
              The actual inference path used is always displayed upon completion with an <strong className="text-gray-900 dark:text-white">On-device</strong> or <strong className="text-gray-900 dark:text-white">Cloud AI</strong> badge. Please avoid entering sensitive personal or confidential information you do not wish processed in the cloud.
            </p>
          </div>
        </section>

        {/* About */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <Info
                size={16}
                className="text-gray-600 dark:text-gray-400"
              />
            </div>
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm">
              About
            </h2>
          </div>

          <dl className="space-y-2 text-sm">
            {[
              { label: 'Project', value: 'PocketBridge AI' },
              { label: 'Hackathon', value: 'Google #BuildHybridAI' },
              {
                label: 'Stack',
                value: 'React 19 + TypeScript + Vite + Firebase',
              },
              {
                label: 'Version',
                value: '0.1.0 (foundation)',
              },
            ].map(({ label, value }) => (
              <div key={label} className="flex gap-2">
                <dt className="text-gray-400 dark:text-gray-500 w-24 shrink-0">
                  {label}
                </dt>
                <dd className="text-gray-700 dark:text-gray-300 font-medium">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Danger zone */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-red-200 dark:border-red-900/50 p-5">
          <h2 className="font-semibold text-red-700 dark:text-red-400 text-sm mb-3">
            Danger Zone
          </h2>

          {!confirmClear ? (
            <div className="flex items-start gap-4">
              <p className="text-sm text-gray-500 dark:text-gray-400 flex-1">
                Permanently delete all notes and subjects
                from local storage.
              </p>
              <button
                onClick={() => setConfirmClear(true)}
                className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              >
                <Trash2 size={14} />
                Clear all data
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                ⚠️ This will permanently delete{' '}
                {notes.length} note
                {notes.length !== 1 ? 's' : ''} and{' '}
                {subjects.length} subject
                {subjects.length !== 1 ? 's' : ''}.
                Are you sure?
              </p>

              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>

                <button
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
                >
                  <Trash2 size={14} />
                  Yes, delete everything
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
