import {
  createContext,
  ReactNode,
  RefObject,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { CheckIn, Receipt } from '../domain/models';

/**
 * Screens are switched in memory, without changing the page address, so the
 * app never interferes with the host portal's own routing.
 */
export type Stage =
  | { name: 'home' }
  | { name: 'profile' }
  | { name: 'guide' }
  | { name: 'questionnaire'; checkIn: CheckIn; studyDay: number }
  | { name: 'confirmation'; checkIn: CheckIn; receipt: Receipt };

interface RouterValue {
  stage: Stage;
  /** True once the participant has moved away from the first screen. */
  navigated: boolean;
  navigate(stage: Stage): void;
}

const RouterContext = createContext<RouterValue | null>(null);

export function RouterProvider({
  children,
  rootRef,
  initial = { name: 'home' },
}: {
  children: ReactNode;
  /** The app's outer element, scrolled into view on each screen change. */
  rootRef?: RefObject<HTMLElement | null>;
  initial?: Stage;
}) {
  const [stage, setStage] = useState<Stage>(initial);
  const [navigated, setNavigated] = useState(false);
  const navigate = useCallback(
    (next: Stage) => {
      setStage(next);
      setNavigated(true);
      // Start the new screen at its top, if the app's top is scrolled away.
      const root = rootRef?.current;
      if (root && root.getBoundingClientRect().top < 0)
        root.scrollIntoView?.({ block: 'start' });
    },
    [rootRef],
  );
  const value = useMemo(
    () => ({ stage, navigated, navigate }),
    [stage, navigated, navigate],
  );
  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
}

export function useRouter(): RouterValue {
  const context = useContext(RouterContext);
  if (!context) throw new Error('RouterProvider is required');
  return context;
}
