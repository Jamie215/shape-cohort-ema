import { useCallback, useEffect, useState } from 'react';
import { AppError, Loadable, Study, errorMessage } from '../domain/models';
import { useApp } from './AppProvider';

/**
 * Runs `load` and tracks its loading, error and ready states. Pass a stable
 * (memoised) `load`; a new function starts a new load. An authentication
 * error ends the session instead of showing an error.
 */
export function useResource<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{
    load: () => Promise<T>;
    revision: number;
    state: Loadable<T>;
  }>();
  const [revision, setRevision] = useState(0);
  const { expire } = useApp();
  useEffect(() => {
    let active = true;
    void load()
      .then((data) => {
        if (active)
          setResult({ load, revision, state: { status: 'ready', data } });
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof AppError && error.code === 'auth') expire();
        else
          setResult({
            load,
            revision,
            state: { status: 'error', message: errorMessage(error) },
          });
      });
    return () => {
      active = false;
    };
  }, [load, revision, expire]);
  const state: Loadable<T> =
    result?.load === load && result.revision === revision
      ? result.state
      : { status: 'loading' };
  return { state, reload: useCallback(() => setRevision((r) => r + 1), []) };
}

/** The signed-in participant's current study and today's check-ins. */
export function useStudy() {
  const { api, session } = useApp();
  const token = session?.token ?? '';
  const load = useCallback(
    (): Promise<Study> => api.getStudy(token),
    [api, token],
  );
  return useResource(load);
}
