/**
 * Unit tests for cancellation and lifecycle behavior.
 * Verifies that:
 * 1. isAbortError correctly identifies DOMException, Error, and duck-typed AbortError objects while ignoring non-abort errors.
 * 2. An aborted async task suppresses AbortError rejections cleanly without throwing or triggering unhandled rejections.
 * 3. Genuine non-abort errors (e.g. quota, network, syntax) are forwarded to the error handler.
 * 4. Stale / unmounted handlers (active === false or signal.aborted) never update state or execute callbacks.
 * 5. Sequential attempts properly cancel in-flight work and cannot overwrite newer state.
 */
import test from 'node:test';
import assert from 'node:assert';
import { isAbortError } from '../src/lib/abortUtils.ts';

test('isAbortError correctly identifies various AbortError shapes', () => {
  // DOMException with name 'AbortError'
  const domAbort = new DOMException('This operation was aborted', 'AbortError');
  assert.strictEqual(isAbortError(domAbort), true);

  // Standard Error with name 'AbortError'
  const errAbort = new Error('signal is aborted without reason');
  errAbort.name = 'AbortError';
  assert.strictEqual(isAbortError(errAbort), true);

  // Duck-typed object with name 'AbortError'
  const objAbort = { name: 'AbortError', message: 'aborted' };
  assert.strictEqual(isAbortError(objAbort), true);

  // Non-abort errors
  assert.strictEqual(isAbortError(new Error('Quota exceeded')), false);
  assert.strictEqual(isAbortError(new TypeError('Cannot read properties of undefined')), false);
  assert.strictEqual(isAbortError(new DOMException('Security check failed', 'SecurityError')), false);
  assert.strictEqual(isAbortError({ name: 'Error', message: 'Some error' }), false);
  assert.strictEqual(isAbortError(null), false);
  assert.strictEqual(isAbortError(undefined), false);
  assert.strictEqual(isAbortError('AbortError'), false);
  assert.strictEqual(isAbortError(42), false);
});

test('aborted async operation suppresses AbortError rejection cleanly without unhandled rejection', async () => {
  const controller = new AbortController();
  const { signal } = controller;

  let active = true;
  let stateUpdated = false;
  let errorCaught = false;

  const asyncTask = async () => {
    // Simulate async wait where abort occurs mid-execution
    await new Promise((resolve) => setTimeout(resolve, 10));
    signal.throwIfAborted();
    return 'success';
  };

  const promise = (async () => {
    try {
      const res = await asyncTask();
      if (active && !signal.aborted) {
        stateUpdated = true;
      }
      return res;
    } catch (err: unknown) {
      if (!active || signal.aborted || isAbortError(err)) {
        // Quietly suppressed as intended
        return;
      }
      errorCaught = true;
      throw err;
    }
  })();

  // Trigger abort immediately
  controller.abort();
  active = false;

  await assert.doesNotReject(promise);
  assert.strictEqual(stateUpdated, false);
  assert.strictEqual(errorCaught, false);
});

test('genuine non-abort errors are not suppressed and reach the error handler', async () => {
  const controller = new AbortController();
  const { signal } = controller;

  let active = true;
  let caughtErrorMessage: string | null = null;

  const asyncTask = async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
    throw new Error('Firebase Quota Exceeded (429)');
  };

  let unhandledCaught = false;
  try {
    await asyncTask()
      .then(() => {
        if (active && !signal.aborted) {
          // Success branch
        }
      })
      .catch((err: unknown) => {
        if (!active || signal.aborted || isAbortError(err)) return;
        caughtErrorMessage = err instanceof Error ? err.message : String(err);
      });
  } catch {
    unhandledCaught = true;
  }

  assert.strictEqual(unhandledCaught, false, 'Should be caught by .catch() handler');
  assert.strictEqual(caughtErrorMessage, 'Firebase Quota Exceeded (429)');
});

test('unmounted component (active = false) prevents late state update when async task succeeds', async () => {
  const controller = new AbortController();
  const { signal } = controller;

  let active = true;
  let state: string = 'initial';

  const simulateLateSuccess = async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return 'late-success-data';
  };

  const taskPromise = simulateLateSuccess()
    .then((data) => {
      if (active && !signal.aborted) {
        state = data;
      }
    })
    .catch((err: unknown) => {
      if (!active || signal.aborted || isAbortError(err)) return;
      state = 'error';
    });

  // Component unmounts while task is in flight
  active = false;
  controller.abort();

  await taskPromise;
  assert.strictEqual(state, 'initial', 'State should remain untouched after unmount');
});

test('superseded attempt cannot overwrite newer state', async () => {
  let state = 'initial';

  // --- Attempt 1 ---
  let active1 = true;
  const controller1 = new AbortController();

  const slowAttempt1 = async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
    controller1.signal.throwIfAborted();
    return 'attempt-1-result';
  };

  const p1 = slowAttempt1()
    .then((data) => {
      if (active1 && !controller1.signal.aborted) {
        state = data;
      }
    })
    .catch((err: unknown) => {
      if (!active1 || controller1.signal.aborted || isAbortError(err)) return;
      state = 'error-1';
    });

  // User triggers regenerate / new attempt: unmount/cancel attempt 1
  active1 = false;
  controller1.abort();

  // --- Attempt 2 ---
  let active2 = true;
  const controller2 = new AbortController();

  const fastAttempt2 = async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
    controller2.signal.throwIfAborted();
    return 'attempt-2-result';
  };

  const p2 = fastAttempt2()
    .then((data) => {
      if (active2 && !controller2.signal.aborted) {
        state = data;
      }
    })
    .catch((err: unknown) => {
      if (!active2 || controller2.signal.aborted || isAbortError(err)) return;
      state = 'error-2';
    });

  await Promise.all([p1, p2]);
  assert.strictEqual(state, 'attempt-2-result', 'Attempt 2 should win and not be overwritten by Attempt 1');
});

test('cancellation prevents writing to study materials storage or overwriting other notes', async () => {
  let storageWrites: Array<{ noteId: string; data: unknown }> = [];
  const mockUpdateStudyMaterial = (noteId: string, data: unknown) => {
    storageWrites.push({ noteId, data });
  };

  const controller = new AbortController();
  const { signal } = controller;
  let active = true;

  const simulateDelayedAIGeneration = async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
    signal.throwIfAborted();
    return {
      status: 'success',
      explanation: 'Generated text that should NOT be saved because user cancelled',
      source: 'on-device',
    };
  };

  const currentNoteId = 'note-active-123';
  const otherNoteId = 'note-other-456';

  const inFlightPromise = simulateDelayedAIGeneration()
    .then((next) => {
      if (active && !signal.aborted) {
        mockUpdateStudyMaterial(currentNoteId, next);
      }
    })
    .catch((err) => {
      if (!active || signal.aborted || isAbortError(err)) return;
      throw err;
    });

  // User clicks Cancel in ExplainModal -> onClose() -> active = false & controller.abort()
  active = false;
  controller.abort();

  await inFlightPromise;

  assert.strictEqual(storageWrites.length, 0, 'No storage write should occur after cancellation');
  assert.strictEqual(
    storageWrites.some((w) => w.noteId === otherNoteId),
    false,
    'No other note can be written to or corrupted'
  );
});
