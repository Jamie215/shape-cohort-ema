import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { EmaApi, ReminderChannel } from '../data/contracts';
import {
  AppError,
  CheckInTimes,
  Loadable,
  Participant,
  errorMessage,
} from '../domain/models';

export interface AppSettings {
  api: EmaApi;
  /** Optional web push reminders; without it, only the preference is saved. */
  reminders?: ReminderChannel;
  /** Called once when the host's sign-in session has ended. */
  onSessionExpired?: () => void;
  /** Direct link to the study guide video (MP4). Hidden when not given. */
  studyVideoUrl?: string;
  /** Where participants update their account details. */
  profileUrl?: string;
  /** Shows "Demo" labels. For test configurations only. */
  demo?: boolean;
}

interface AppContextValue extends AppSettings {
  participant: Participant;
  expired: boolean;
  expire(): void;
  updateReminders(enabled: boolean): Promise<void>;
  updateCheckInTimes(times: CheckInTimes): Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * Loads the participant, then provides them, the API and preference actions
 * to every screen. Sign-in itself belongs to the host portal.
 */
export function AppProvider({
  settings,
  children,
  fallback,
}: {
  settings: AppSettings;
  children: ReactNode;
  /** Shown while loading the participant, or if that fails or expires. */
  fallback: (state: {
    loading: boolean;
    expired: boolean;
    message?: string;
    retry(): void;
  }) => ReactNode;
}) {
  const { api, reminders, onSessionExpired } = settings;
  const [participant, setParticipant] = useState<Loadable<Participant>>({
    status: 'loading',
  });
  const [expired, setExpired] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const notified = useRef(false);
  const expire = useCallback(() => {
    setExpired(true);
    if (!notified.current) {
      notified.current = true;
      onSessionExpired?.();
    }
  }, [onSessionExpired]);
  useEffect(() => {
    let active = true;
    api.getParticipant().then(
      (data) => {
        if (active) setParticipant({ status: 'ready', data });
      },
      (error) => {
        if (!active) return;
        if (error instanceof AppError && error.code === 'auth') expire();
        else setParticipant({ status: 'error', message: errorMessage(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [api, attempt, expire]);
  const retry = useCallback(() => {
    setParticipant({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);
  async function guarded<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof AppError && error.code === 'auth') expire();
      throw error;
    }
  }
  async function updateReminders(enabled: boolean) {
    // Register the device first, so the preference is only saved as "on"
    // once this device can actually receive reminders.
    if (enabled && reminders) await reminders.enable();
    const data = await guarded(() => api.setReminders(enabled));
    setParticipant({ status: 'ready', data });
    if (!enabled && reminders) await reminders.disable().catch(() => {});
  }
  async function updateCheckInTimes(times: CheckInTimes) {
    const data = await guarded(() => api.setCheckInTimes(times));
    setParticipant({ status: 'ready', data });
  }
  if (expired || participant.status !== 'ready')
    return (
      <>
        {fallback({
          loading: participant.status === 'loading' && !expired,
          expired,
          message:
            participant.status === 'error' ? participant.message : undefined,
          retry,
        })}
      </>
    );
  return (
    <AppContext.Provider
      value={{
        ...settings,
        participant: participant.data,
        expired,
        expire,
        updateReminders,
        updateCheckInTimes,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('AppProvider is required');
  return context;
}

/** Loads data for a screen, with loading, error and retry states. */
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
    load().then(
      (data) => {
        if (active)
          setResult({ load, revision, state: { status: 'ready', data } });
      },
      (error) => {
        if (!active) return;
        if (error instanceof AppError && error.code === 'auth') expire();
        else
          setResult({
            load,
            revision,
            state: { status: 'error', message: errorMessage(error) },
          });
      },
    );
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
