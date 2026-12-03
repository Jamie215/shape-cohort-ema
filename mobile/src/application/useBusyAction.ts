import { useCallback, useRef, useState } from 'react';
import { errorMessage } from '../domain/models';

/**
 * Runs one async action at a time. While it runs, `busy` is true and further
 * calls are ignored. By default a failure is shown through `error`; pass
 * `onError` to handle it another way (rethrow it, for example).
 *
 * `pendingRef` changes immediately, before React re-renders, so use it to
 * guard taps that can arrive in the same frame.
 */
export function useBusyAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const pendingRef = useRef(false);
  const run = useCallback(
    async (
      action: () => Promise<void>,
      onError: (error: unknown) => void = (e) => setError(errorMessage(e)),
    ) => {
      if (pendingRef.current) return;
      pendingRef.current = true;
      setBusy(true);
      setError(undefined);
      try {
        await action();
      } catch (e) {
        onError(e);
      } finally {
        pendingRef.current = false;
        setBusy(false);
      }
    },
    [],
  );
  return { busy, error, setError, pendingRef, run };
}
