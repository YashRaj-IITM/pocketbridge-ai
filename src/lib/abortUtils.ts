/**
 * abortUtils — helpers for handling AbortController and AbortSignal cancellation
 * without swallowing unexpected runtime errors or leaking unhandled rejections.
 */

/**
 * Checks whether an unknown error was caused by aborting an operation
 * via AbortController / AbortSignal.
 */
export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  if (
    typeof err === 'object' &&
    'name' in err &&
    (err as { name: unknown }).name === 'AbortError'
  ) {
    return true;
  }
  return false;
}
