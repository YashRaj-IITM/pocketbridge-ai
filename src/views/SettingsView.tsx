/**
 * Settings view — Compact responsive two-column academic layout:
 * Column 1: Appearance & AI Diagnostics (theme selection, hybrid AI status, model pre-warming)
 * Column 2: Storage, Architecture & Reset (storage stats, JSON export, privacy disclosures, local reset)
 */
import {
  Trash2,
  Download,
  Info,
  Shield,
  Cpu,
  RefreshCw,
  Loader2,
  Sun,
  Moon,
  Monitor,
  Check,
  HardDrive,
} from 'lucide-react';
import { useState } from 'react';
import type { Note, Subject, ThemePreference } from '../types';
import {
  useAIDiagnostics,
  type DiagnosticStatus,
} from '../hooks/useAIDiagnostics';
import { useTheme } from '../hooks/useTheme';
import { initializeDeviceModel } from '../lib/hybridAI';
import { ThemeTogglePopover } from '../components/ThemeTogglePopover';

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

function storageEstimate(notes: Note[], subjects: Subject[]): string {
  try {
    const bytes =
      new Blob([JSON.stringify(notes)]).size +
      new Blob([JSON.stringify(subjects)]).size;

    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  } catch {
    return 'Unknown';
  }
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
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
  const [notesExporting, setNotesExporting] = useState(false);
  const [subjectsExporting, setSubjectsExporting] = useState(false);
  const [exportAnnouncement, setExportAnnouncement] = useState('');
  const size = storageEstimate(notes, subjects);
  const { result, check } = useAIDiagnostics();

  function handleExportNotes() {
    downloadJson(notes, 'pocketbridge-notes.json');
    setNotesExporting(true);
    setExportAnnouncement('Downloading notes');
    setTimeout(() => {
      setNotesExporting(false);
      setExportAnnouncement('');
    }, 2000);
  }

  function handleExportSubjects() {
    downloadJson(subjects, 'pocketbridge-subjects.json');
    setSubjectsExporting(true);
    setExportAnnouncement('Downloading subjects');
    setTimeout(() => {
      setSubjectsExporting(false);
      setExportAnnouncement('');
    }, 2000);
  }

  const isChecking = result.status === 'checking';

  const [initStatus, setInitStatus] = useState<
    'idle' | 'initializing' | 'downloading' | 'success' | 'error'
  >('idle');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [initErrorMessage, setInitErrorMessage] = useState<string | null>(null);

  const isInitializing =
    initStatus === 'initializing' || initStatus === 'downloading';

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
          'AI features are currently unavailable. Check your connection or use a supported browser with on-device Gemini Nano.',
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
      description: 'Warm paper background for daylight reading',
      icon: Sun,
    },
    {
      id: 'dark',
      label: 'Dark',
      description: 'Dark slate background for evening study',
      icon: Moon,
    },
    {
      id: 'system',
      label: 'System',
      description: 'Follow system appearance',
      icon: Monitor,
    },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="shrink-0 z-10 bg-[#FCFBF8]/95 dark:bg-[#1E2024]/95 backdrop-blur-md border-b border-[#DDD8CD] dark:border-[#34373D] px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-serif font-semibold text-xl text-[#1F2328] dark:text-[#E8E6E1]">
              Settings
            </h1>
            <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] mt-0.5">
              Reading preferences, on-device AI diagnostics, and local storage.
            </p>
          </div>
          <ThemeTogglePopover />
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-4 sm:p-6 pb-6 sm:pb-8 max-w-5xl w-full mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
          {/* ── Left Column: Appearance & AI Diagnostics ── */}
          <div className="space-y-4 sm:space-y-5">
            {/* Appearance Section */}
            <section
              aria-labelledby="appearance-heading"
              className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-4 sm:p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center shrink-0">
                  <Sun size={16} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />
                </div>
                <div>
                  <h2
                    id="appearance-heading"
                    className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base"
                  >
                    Reading Appearance
                  </h2>
                  <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                    Choose between warm ink surfaces, dark mode, or system default.
                  </p>
                </div>
              </div>

              {/* Compact theme selector */}
              <div
                className="grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Appearance selection"
              >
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
                        flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-all min-h-[42px]
                        ${
                          isActive
                            ? 'border-[#1F3A5F] dark:border-[#8FB0E0] bg-[#E1E6ED] dark:bg-[#283345] text-[#1F3A5F] dark:text-[#8FB0E0] shadow-2xs'
                            : 'border-[#DDD8CD] dark:border-[#34373D] text-[#5B6068] dark:text-[#A3A7AE] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] hover:text-[#1F2328] dark:hover:text-[#E8E6E1]'
                        }
                        focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                      `}
                    >
                      <Icon size={15} />
                      <span>{opt.label}</span>
                      {isActive && <Check size={13} className="stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* AI Diagnostics Section (Prominent) */}
            <section
              aria-labelledby="ai-diagnostics-heading"
              className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-4 sm:p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center shrink-0">
                    <Cpu size={16} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />
                  </div>
                  <div>
                    <h2
                      id="ai-diagnostics-heading"
                      className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base"
                    >
                      AI Engine &amp; Diagnostics
                    </h2>
                    <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                      Check on-device AI status and prepare offline models.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void check()}
                  disabled={isChecking}
                  className="
                    flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold
                    bg-[#1F3A5F] hover:bg-[#162C48] text-white
                    dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418]
                    disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-2xs min-h-[36px]
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                  "
                >
                  <RefreshCw size={12} className={isChecking ? 'animate-spin' : ''} />
                  <span>{isChecking ? 'Checking...' : 'Check Availability'}</span>
                </button>
              </div>

              {/* Diagnostic status block */}
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg bg-[#F0EDE5]/60 dark:bg-[#25282D]/60 border border-[#DDD8CD]/60 dark:border-[#34373D]/60 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="text-[#5B6068] dark:text-[#A3A7AE] font-medium">On-Device Prompt API:</span>
                  <span className="font-semibold text-[#1F2328] dark:text-[#E8E6E1]">
                    {STATUS_LABELS[result.status]}
                  </span>
                </div>

                {result.rawValue !== null && (
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-[#5B6068] dark:text-[#A3A7AE]">Raw API response:</span>
                    <code className="font-mono text-[#1F2328] dark:text-[#E8E6E1]">{result.rawValue}</code>
                  </div>
                )}

                {result.checkedAt !== null && (
                  <div className="flex items-center justify-between flex-wrap gap-1 text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                    <span>Last verified:</span>
                    <span>{result.checkedAt}</span>
                  </div>
                )}

                {result.errorMessage !== null && (
                  <div className="pt-1 text-red-600 dark:text-red-400">
                    <p className="font-semibold">Diagnostic details:</p>
                    <p className="mt-0.5">{result.errorMessage}</p>
                  </div>
                )}
              </div>

              {/* Prepare model action */}
              <div className="pt-3 border-t border-[#F0EDE5] dark:border-[#2A2D33] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#1F2328] dark:text-[#E8E6E1]">
                      Prepare On-Device AI
                    </h3>
                    <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE] mt-0.5">
                      Download Gemini Nano in Chrome for instant, private offline studying.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handlePrewarmModel()}
                    disabled={isInitializing}
                    className="
                      flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium
                      border border-[#DDD8CD] dark:border-[#34373D]
                      text-[#1F2328] dark:text-[#E8E6E1]
                      hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
                      disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[36px]
                      focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                    "
                  >
                    <Cpu
                      size={13}
                      className={isInitializing ? 'animate-pulse text-[#1F3A5F] dark:text-[#8FB0E0]' : ''}
                    />
                    <span>
                      {initStatus === 'initializing'
                        ? 'Connecting…'
                        : initStatus === 'downloading'
                          ? `Downloading (${downloadProgress ?? 0}%)`
                          : 'Prepare Model'}
                    </span>
                  </button>
                </div>

                {initStatus !== 'idle' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-lg bg-[#F0EDE5]/60 dark:bg-[#25282D]/60 border border-[#DDD8CD]/60 dark:border-[#34373D]/60 p-3 text-xs space-y-1.5"
                  >
                    {initStatus === 'initializing' && (
                      <p className="text-[#1F2328] dark:text-[#E8E6E1] flex items-center gap-1.5">
                        <Loader2 size={12} className="animate-spin text-[#1F3A5F] dark:text-[#8FB0E0]" />
                        Connecting to Firebase AI Logic and checking device capabilities…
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
                        ✓ On-device model initialized and ready for instant offline inference.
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
          </div>

          {/* ── Right Column: Storage, Privacy & Reset ── */}
          <div className="space-y-4 sm:space-y-5">
            {/* Storage & Export Section */}
            <section
              aria-labelledby="storage-export-heading"
              className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-4 sm:p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center shrink-0">
                    <HardDrive size={16} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />
                  </div>
                  <div>
                    <h2
                      id="storage-export-heading"
                      className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base"
                    >
                      Local Storage &amp; Export
                    </h2>
                    <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                      Manage browser-stored study data and export backups.
                    </p>
                  </div>
                </div>

                <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                  Total: <strong className="font-mono text-[#1F2328] dark:text-[#E8E6E1]">{size}</strong>
                </span>
              </div>

              {/* Concise statistics strip */}
              <div className="grid grid-cols-3 gap-2 text-center p-2.5 rounded-lg bg-[#F0EDE5]/60 dark:bg-[#25282D]/60 border border-[#DDD8CD]/60 dark:border-[#34373D]/60">
                <div>
                  <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE] block">Notes</span>
                  <span className="font-mono font-semibold text-sm text-[#1F2328] dark:text-[#E8E6E1]">{notes.length}</span>
                </div>
                <div className="border-x border-[#DDD8CD]/60 dark:border-[#34373D]/60">
                  <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE] block">Subjects</span>
                  <span className="font-mono font-semibold text-sm text-[#1F2328] dark:text-[#E8E6E1]">{subjects.length}</span>
                </div>
                <div>
                  <span className="text-xs text-[#5B6068] dark:text-[#A3A7AE] block">Storage</span>
                  <span className="font-mono font-semibold text-sm text-[#1F2328] dark:text-[#E8E6E1]">{size}</span>
                </div>
              </div>

              {/* Accessible status live region for export notifications */}
              <div className="sr-only" role="status" aria-live="polite">
                {exportAnnouncement}
              </div>

              {/* Export action buttons with contrast-corrected icons */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportNotes}
                  disabled={notes.length === 0}
                  aria-label={notesExporting ? 'Downloading notes' : 'Export notes as JSON'}
                  className="
                    flex-1 flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold
                    bg-[#1F3A5F] hover:bg-[#162C48] text-white
                    dark:bg-[#8FB0E0] dark:hover:bg-[#A6C0E8] dark:text-[#101418]
                    disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-2xs min-h-[38px]
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                  "
                >
                  {notesExporting ? (
                    <>
                      <Download size={14} className="text-emerald-300 dark:text-[#101418] animate-pulse" aria-hidden="true" />
                      <span>Downloading notes…</span>
                    </>
                  ) : (
                    <>
                      <Download size={14} aria-hidden="true" />
                      <span>Export Notes ({notes.length})</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExportSubjects}
                  disabled={subjects.length === 0}
                  aria-label={subjectsExporting ? 'Downloading subjects' : 'Export subjects as JSON'}
                  className="
                    flex-1 flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium
                    border border-[#DDD8CD] dark:border-[#34373D]
                    text-[#1F2328] dark:text-[#E8E6E1]
                    hover:bg-[#F0EDE5] dark:hover:bg-[#25282D]
                    disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[38px]
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D9E] dark:focus-visible:ring-[#A6C0E8]
                  "
                >
                  {subjectsExporting ? (
                    <>
                      <Download size={14} className="text-emerald-600 dark:text-emerald-400 animate-pulse" aria-hidden="true" />
                      <span>Downloading subjects…</span>
                    </>
                  ) : (
                    <>
                      <Download size={14} aria-hidden="true" />
                      <span>Export Subjects ({subjects.length})</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Architecture & Privacy Section */}
            <section
              aria-labelledby="privacy-about-heading"
              className="bg-[#FCFBF8] dark:bg-[#1E2024] rounded-xl border border-[#DDD8CD] dark:border-[#34373D] p-4 sm:p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 dark:bg-[#8FB0E0]/15 border border-[#DDD8CD] dark:border-[#34373D] flex items-center justify-center shrink-0">
                  <Shield size={16} className="text-[#1F3A5F] dark:text-[#8FB0E0]" />
                </div>
                <div>
                  <h2
                    id="privacy-about-heading"
                    className="font-serif font-semibold text-[#1F2328] dark:text-[#E8E6E1] text-base"
                  >
                    Privacy, Architecture &amp; Reset
                  </h2>
                  <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                    Study privacy, app details, and local data reset.
                  </p>
                </div>
              </div>

              {/* Privacy commitments */}
              <div className="space-y-2 text-xs text-[#5B6068] dark:text-[#A3A7AE] leading-relaxed">
                <div className="flex items-start gap-2">
                  <span className="text-[#1F3A5F] dark:text-[#8FB0E0] font-bold">·</span>
                  <p>
                    <strong className="text-[#1F2328] dark:text-[#E8E6E1]">Local-First Storage:</strong> All notes, flashcards, and quizzes are saved directly in your browser's local storage for complete privacy.
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[#1F3A5F] dark:text-[#8FB0E0] font-bold">·</span>
                  <p>
                    <strong className="text-[#1F2328] dark:text-[#E8E6E1]">Hybrid Inference:</strong> Runs locally on your device with Gemini Nano when supported, or connects securely to Google Gemini in the cloud.
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[#1F3A5F] dark:text-[#8FB0E0] font-bold">·</span>
                  <p>
                    <strong className="text-[#1F2328] dark:text-[#E8E6E1]">Clear AI Source:</strong> Every study material clearly shows whether it was created on-device or via cloud AI.
                  </p>
                </div>
              </div>

              {/* About metadata */}
              <div className="pt-3 border-t border-[#F0EDE5] dark:border-[#2A2D33]">
                <div className="flex items-center gap-2 mb-2">
                  <Info size={14} className="text-[#5B6068] dark:text-[#A3A7AE]" />
                  <h3 className="text-xs font-semibold text-[#5B6068] dark:text-[#A3A7AE]">
                    About PocketBridge AI
                  </h3>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    { label: 'Event', value: 'Google #BuildHybridAI 2026' },
                    { label: 'Stack', value: 'React 19 · TypeScript · Firebase' },
                    { label: 'Model', value: 'Gemini Nano (Local) / Gemini 3.5 Flash Lite' },
                    { label: 'Release', value: '1.0.0 (Production)' },
                  ].map(({ label, value }) => (
                    <div key={label} className="p-2 rounded-md bg-[#F0EDE5]/50 dark:bg-[#25282D]/50 border border-[#DDD8CD]/50 dark:border-[#34373D]/50">
                      <dt className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">{label}</dt>
                      <dd className="text-xs font-medium text-[#1F2328] dark:text-[#E8E6E1] mt-0.5">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Danger zone / Reset */}
              <div className="pt-3 border-t border-red-200/80 dark:border-red-900/40">
                <h3 className="text-xs font-semibold text-red-700 dark:text-red-400 mb-1.5">
                  Reset Local Storage
                </h3>

                {!confirmClear ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[#5B6068] dark:text-[#A3A7AE]">
                      Permanently delete all notes, subjects and saved study materials from this browser.
                    </p>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="shrink-0 flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors min-h-[36px]"
                    >
                      <Trash2 size={13} />
                      <span>Clear all data</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 p-3.5 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60">
                    <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                      ⚠️ This will permanently delete {notes.length} note{notes.length !== 1 ? 's' : ''} and {subjects.length} subject{subjects.length !== 1 ? 's' : ''}. Are you sure?
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DDD8CD] dark:border-[#34373D] text-[#1F2328] dark:text-[#E8E6E1] hover:bg-[#F0EDE5] dark:hover:bg-[#25282D] transition-colors min-h-[34px]"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClearAll();
                          setConfirmClear(false);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors min-h-[34px]"
                      >
                        <Trash2 size={13} />
                        <span>Yes, delete everything</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
