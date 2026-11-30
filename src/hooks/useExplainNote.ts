/**
 * useExplainNote — generates an AI explanation of a note using Firebase AI
 * Logic with InferenceMode.PREFER_ON_DEVICE.
 *
 * The Firebase SDK owns both paths:
 *  - On-device: SDK's ChromeAdapter calls Chrome's Gemini Nano internally.
 *  - Cloud:     SDK falls back to the configured Gemini cloud model.
 *
 * We never call window.LanguageModel directly for content generation. The SDK
 * handles the routing. result.response.inferenceSource tells us which path ran.
 *
 * Rules:
 *  - Never simulates a response.
 *  - Never triggers a Gemini Nano download on page load.
 *  - initializeDeviceModel() is exposed via regenerate(true) so Settings can
 *    pre-warm after a user gesture.
 *  - Aborts in-flight work when the component unmounts or note changes.
 *  - Surfaces which inference path actually ran (on-device vs cloud).
 */
import { useState, useEffect, useCallback } from 'react';
import type { Note, SavedExplanation, SavedProvenance } from '../types';
import { generateContent } from '../lib/hybridAI';
import { isCloudAIAvailable } from '../lib/firebase';
import { isAbortError } from '../lib/abortUtils';
import { updateStudyMaterialForNote } from '../lib/storage';

export type ExplainStatus =
  | 'checking'
  | 'generating'
  | 'success'
  | 'unavailable'
  | 'error';

/** Which inference path was used for this result. */
export type InferenceSource = 'on-device' | 'cloud' | null;

export type ExplainState = {
  status: ExplainStatus;
  /** The model's response, only when status === 'success'. */
  explanation: string | null;
  /** Human-readable error, only when status === 'error'. */
  errorMessage: string | null;
  /** Which inference path produced the result. */
  source: InferenceSource;
};

type ExplainInput = Pick<Note, 'title' | 'content'>;

const CHECKING: ExplainState = { status: 'checking', explanation: null, errorMessage: null, source: null };
const GENERATING: ExplainState = { status: 'generating', explanation: null, errorMessage: null, source: null };

const SYSTEM_PROMPT = [
  'You are a patient tutor inside a note-taking app.',
  "Explain the student's note clearly in plain language.",
  'Start with a one-sentence summary, then walk through the key ideas step by step,',
  'define any jargon, and add a short example where it helps.',
  'Stick to what the note says plus widely known background knowledge.',
  'If the note is unclear or incomplete, say so instead of inventing facts.',
  'Use plain text only: no markdown symbols such as #, * or backticks.',
].join(' ');

function buildPrompt({ title, content }: ExplainInput): string {
  return `${SYSTEM_PROMPT}\n\nTitle: ${title}\n\nNote:\n${content}\n\nExplain this note.`;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err;
  return 'Unknown error';
}

/**
 * Runs one full explain cycle and RETURNS the final state. Never calls
 * setState itself, so the caller decides whether the result is still wanted.
 */
async function generateExplanation(
  note: ExplainInput,
  signal: AbortSignal,
  onGenerating: () => void,
): Promise<ExplainState> {
  if (note.content.trim() === '') {
    return {
      status: 'error',
      explanation: null,
      errorMessage: 'This note has no content to explain. Add some text and try again.',
      source: null,
    };
  }

  if (!isCloudAIAvailable()) {
    return {
      status: 'unavailable',
      explanation: null,
      errorMessage:
        'AI features are currently unavailable. Check your connection or use a supported browser with on-device Gemini Nano.',
      source: null,
    };
  }

  signal.throwIfAborted();
  onGenerating();

  try {
    const result = await generateContent(buildPrompt(note), signal);
    signal.throwIfAborted();

    if (!result || !result.text) {
      throw new Error('The model returned an empty response.');
    }

    const src: InferenceSource =
      result.source === 'on_device' ? 'on-device'
      : result.source === 'in_cloud' ? 'cloud'
      : null;

    return { status: 'success', explanation: result.text, errorMessage: null, source: src };
  } catch (err) {
    signal.throwIfAborted();
    return { status: 'error', explanation: null, errorMessage: toErrorMessage(err), source: null };
  }
}

export function useExplainNote(
  note: ExplainInput & { id?: string; updatedAt?: number },
  initialSaved?: SavedExplanation | null,
) {
  const { title, content, id: noteId, updatedAt: noteUpdatedAt } = note;
  const [state, setState] = useState<ExplainState>(() => {
    if (initialSaved) {
      const src: InferenceSource =
        initialSaved.source === 'on-device' ? 'on-device'
        : initialSaved.source === 'cloud' ? 'cloud'
        : null;
      return {
        status: 'success',
        explanation: initialSaved.text,
        errorMessage: null,
        source: src,
      };
    }
    return CHECKING;
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Zero AI calls when displaying saved study material without user regenerate gesture
    if (attempt === 0 && initialSaved) {
      return;
    }

    let active = true;
    const controller = new AbortController();
    const { signal } = controller;

    void generateExplanation({ title, content }, signal, () => {
      if (active && !signal.aborted) setState(GENERATING);
    })
      .then((next) => {
        if (active && !signal.aborted) {
          setState(next);
          if (next.status === 'success' && next.explanation && noteId) {
            const savedSource: SavedProvenance =
              next.source === 'on-device' ? 'on-device'
              : next.source === 'cloud' ? 'cloud'
              : 'unknown';
            updateStudyMaterialForNote(
              noteId,
              {
                explanation: {
                  text: next.explanation,
                  source: savedSource,
                  generatedAt: Date.now(),
                  sourceNoteUpdatedAt: noteUpdatedAt ?? Date.now(),
                },
              },
              { requireActiveNote: true }
            );
          }
        }
      })
      .catch((err: unknown) => {
        if (!active || signal.aborted || isAbortError(err)) return;
        setState({
          status: 'error',
          explanation: null,
          errorMessage: toErrorMessage(err),
          source: null,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [title, content, attempt, initialSaved, noteId, noteUpdatedAt]);

  const isBusy = state.status === 'checking' || state.status === 'generating';

  const regenerate = useCallback(() => {
    if (isBusy) return;
    setState(CHECKING);
    setAttempt((n) => n + 1);
  }, [isBusy]);

  const isFromSaved = attempt === 0 && Boolean(initialSaved) && state.status === 'success';

  return { state, isBusy, regenerate, isFromSaved };
}
