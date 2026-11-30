/**
 * Settings view — appearance preference, storage info,
 * data management, AI diagnostics, and project info.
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
  Sun,
  Moon,
  Monitor,
  Check,
} from 'lucide-react';
import { useState } from 'react';
import type { Note, Subject, ThemePreference } from '../types';
import {
  useAIDiagnostics,
  type DiagnosticStatus,
} from '../hooks/useAIDiagnostics';
import { useTheme } from '../hooks/useTheme';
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
  const { theme, setTheme } = useTheme();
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

  const THEME_OPTIONS: Array<{
    id: ThemePreference;
    label: string;
    description: string;
    icon: typeof Sun;
  }> = [
    {
      id: 'light',
      label: 'Light',
      description: 'Warm natural paper surfaces with scholarly ink',
      icon: Sun,
    },
    {
      id: 'dark',
      label: 'Dark',
      description: 'Study desk night mode with restrained contrast',
      icon: Moon,
    },
    {
      id: 'system',
      label: 'System',
      description: 'Automatically match operating system appearance',
      icon: Monitor,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#F7F5F0] dark:bg-[#16171A] border-b border-[#DDD8CD] dark:border-[#34373D] px-6 py-4">
        <h1 className="font-serif font-semibold text-lg text-[#1F2328] dark:text-[#E8E6E1]">
          Settings
        </h1>
      </div>

      <div className="p-6 max-w-2xl space-y-6">
        {/* Appearance Control Section */}
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-5 shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Sun size={16} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />
            </div>
            <div>
              <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm">
                Appearance
              </h2>
              <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                Select your preferred reading theme or follow system settings.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4" role="radiogroup" aria-label="Appearance selection">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isActive = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => setTheme(opt.id)}
                  className={`
                    flex flex-col items-start p-3.5 rounded-lg border text-left transition-all
                    ${
                      isActive
                        ? 'border-[#1F3A5F] dark:border-[#8FB0E0] bg-[#E1E6ED]/60 dark:bg-[#283345]/70 text-[#1F2328] dark:text-[#E8E6E1] shadow-2xs'
                        : 'border-[#DDD8CD] dark:border-[#34373D] text-[#5B6068] dark:text-[#A3A7AE] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]'
                    }
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3A5F] dark:focus-visible:ring-[#8FB0E0]
                  `}
                >
                  <div className="flex items-center justify-between w-full mb-1.5">
                    <Icon size={16} className={isActive ? 'text-[#1F3A5F] dark:text-[#8FB0E0]' : 'text-[#5B6068] dark:text-[#A3A7AE]'} />
                    {isActive && (
                      <Check size={14} className="text-[#1F3A5F] dark:text-[#8FB0E0] stroke-[2.5]" />
                    )}
                  </div>
                  <span className="text-sm font-semibold text-[#1F2328] dark:text-[#E8E6E1]">
                    {opt.label}
                  </span>
                  <span className="text-[11px] text-[#5B6068] dark:text-[#A3A7AE] mt-0.5 leading-snug">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Storage info */}
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-5 shadow-2xs">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Database
                size={16}
                className="text-[#1F3A5F] dark:text-[#8FB0E0]"
              />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm">
              Local Browser Storage
            </h2>
          </div>

          <dl className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: 'Notes', value: notes.length },
              { label: 'Subjects', value: subjects.length },
              { label: 'Size', value: size },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-lg bg-[#F0EDE5]/60 dark:bg-[#25282D]/60 border border-[#DDD8CD]/60 dark:border-[#34373D]/60"
              >
                <dt className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                  {item.label}
                </dt>
                <dd className="font-semibold text-base font-mono text-[#1F2328] dark:text-[#E8E6E1] mt-0.5">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] mt-3">
            Notes and study materials save locally in your browser for instant, private review.
          </p>
        </section>

        {/* Export */}
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-5 shadow-2xs">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
              <Download
                size={16}
                className="text-emerald-700 dark:text-emerald-400"
              />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm">
              Export Data
            </h2>
          </div>

          <p className="text-sm text-[#5B6068] dark:text-[#A3A7AE] mb-4">
            Download your notes and subjects as JSON files for offline backup or transfer.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                downloadJson(notes, 'pocketbridge-notes.json')
              }
              disabled={notes.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs"
            >
              <Download size={14} />
              Export Notes
            </button>

            <button
              onClick={() =>
                downloadJson(subjects, 'pocketbridge-subjects.json')
              }
              disabled={subjects.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-[#DDD8CD] dark:border-[#34373D] text-[#1F2328] dark:text-[#E8E6E1] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download size={14} />
              Export Subjects
            </button>
          </div>
        </section>

        {/* AI Diagnostics */}
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-5 shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Cpu
                size={16}
                className="text-[#1F3A5F] dark:text-[#8FB0E0]"
              />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm">
              AI Diagnostics
            </h2>
          </div>

          <p className="text-sm text-[#5B6068] dark:text-[#A3A7AE] mb-4">
            Check whether Chrome supports on-device AI on this device. This check inspects browser capabilities without sending note content to any server.
          </p>

          <button
            type="button"
            onClick={() => void check()}
            disabled={isChecking}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#1F3A5F] hover:bg-[#162C48] text-white dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs"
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
            className="mt-4 rounded-lg bg-[#F0EDE5]/60 dark:bg-[#25282D]/60 border border-[#DDD8CD]/60 dark:border-[#34373D]/60 p-4 space-y-3"
          >
            <div>
              <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                Status
              </p>
              <p className="text-sm font-semibold text-[#1F2328] dark:text-[#E8E6E1] mt-0.5">
                {STATUS_LABELS[result.status]}
              </p>
            </div>

            {result.rawValue !== null && (
              <div>
                <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                  Raw API response
                </p>
                <code className="text-xs font-mono text-[#1F2328] dark:text-[#E8E6E1] break-all">
                  {result.rawValue}
                </code>
              </div>
            )}

            {result.checkedAt !== null && (
              <div>
                <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                  Last checked
                </p>
                <p className="text-xs text-[#1F2328] dark:text-[#E8E6E1]">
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

          <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] mt-3">
            If on-device AI is unavailable or downloading, PocketBridge AI automatically routes requests to cloud AI through Firebase AI Logic.
          </p>

          {/* On-device model preparation via Firebase AI Logic */}
          <div className="mt-6 pt-5 border-t border-[#DDD8CD] dark:border-[#34373D]">
            <h3 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm mb-1">
              On-Device Model Preparation
            </h3>
            <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] mb-3 leading-relaxed">
              Pre-warm Chrome&apos;s Gemini Nano through Firebase AI Logic following an explicit user gesture. The model will never download unprompted in the background.
            </p>

            <button
              type="button"
              onClick={() => void handlePrewarmModel()}
              disabled={isInitializing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-[#DDD8CD] dark:border-[#34373D] text-[#1F2328] dark:text-[#E8E6E1] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Cpu
                size={14}
                className={isInitializing ? 'animate-pulse text-[#1F3A5F] dark:text-[#8FB0E0]' : ''}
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
                className="mt-3 rounded-lg bg-[#F0EDE5]/60 dark:bg-[#25282D]/60 border border-[#DDD8CD]/60 dark:border-[#34373D]/60 p-3 text-xs space-y-1.5"
              >
                {initStatus === 'initializing' && (
                  <p className="text-[#1F2328] dark:text-[#E8E6E1] flex items-center gap-1.5">
                    <Loader2 size={12} className="animate-spin text-[#1F3A5F] dark:text-[#8FB0E0]" />
                    Connecting to Firebase AI Logic and checking device model status…
                  </p>
                )}
                {initStatus === 'downloading' && (
                  <div>
                    <p className="text-[#1F2328] dark:text-[#E8E6E1] mb-1 flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin text-[#1F3A5F] dark:text-[#8FB0E0]" />
                      Downloading on-device model ({downloadProgress ?? 0}%)…
                    </p>
                    <div className="w-full bg-[#DDD8CD] dark:bg-[#34373D] h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-[#1F3A5F] dark:bg-[#8FB0E0] h-1.5 rounded-full transition-all duration-300"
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
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-5 shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Shield
                size={16}
                className="text-[#1F3A5F] dark:text-[#8FB0E0]"
              />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm">
              Privacy &amp; Data Handling
            </h2>
          </div>

          <div className="text-sm text-[#5B6068] dark:text-[#A3A7AE] space-y-2.5 leading-relaxed">
            <p>
              Your notes and subjects are stored locally on your device in{' '}
              <code className="text-xs bg-[#F0EDE5] dark:bg-[#25282D] px-1.5 py-0.5 rounded text-[#1F2328] dark:text-[#E8E6E1] border border-[#DDD8CD] dark:border-[#34373D] font-mono">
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
              The actual inference path used is always displayed upon completion with an <strong className="text-[#1F2328] dark:text-[#E8E6E1]">On-device</strong> or <strong className="text-[#1F2328] dark:text-[#E8E6E1]">Cloud AI</strong> badge. Please avoid entering sensitive personal or confidential information you do not wish processed in the cloud.
            </p>
          </div>
        </section>

        {/* About */}
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-5 shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-[#F0EDE5] dark:bg-[#25282D] border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center">
              <Info
                size={16}
                className="text-[#5B6068] dark:text-[#A3A7AE]"
              />
            </div>
            <h2 className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-sm">
              About
            </h2>
          </div>

          <dl className="space-y-2 text-sm">
            {[
              { label: 'Project', value: 'PocketBridge AI' },
              { label: 'Hackathon', value: 'Google #BuildHybridAI 2026' },
              {
                label: 'Stack',
                value: 'React 19 + TypeScript + Vite + Firebase AI Logic',
              },
              {
                label: 'Version',
                value: '1.0.0 (Release Candidate)',
              },
            ].map(({ label, value }) => (
              <div key={label} className="flex gap-2">
                <dt className="text-[#5B6068] dark:text-[#A3A7AE] w-24 shrink-0 text-xs mt-0.5">
                  {label}
                </dt>
                <dd className="text-[#1F2328] dark:text-[#E8E6E1] font-medium">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Danger zone */}
        <section className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-red-200 dark:border-red-900/50 p-5 shadow-2xs">
          <h2 className="font-serif font-semibold text-red-700 dark:text-red-400 text-sm mb-3">
            Danger Zone
          </h2>

          {!confirmClear ? (
            <div className="flex items-start gap-4">
              <p className="text-sm text-[#5B6068] dark:text-[#A3A7AE] flex-1">
                Permanently delete all notes, subjects and saved study materials from local storage.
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
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-[#DDD8CD] dark:border-[#34373D] text-[#1F2328] dark:text-[#E8E6E1] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] transition-colors"
                >
                  Cancel
                </button>

                <button
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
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
