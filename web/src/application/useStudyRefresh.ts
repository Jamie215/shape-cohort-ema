import { useEffect } from 'react';
import { Study } from '../domain/models';

/** Wait a moment past the opening or closing time, so the server is past it. */
const MARGIN_MS = 1_000;
/** How soon to ask again when the server has not caught up, or was offline. */
const RETRY_MS = 60_000;
/** The longest delay setTimeout can hold (about 24 days). */
const MAX_DELAY_MS = 2 ** 31 - 1;

/** How long until a check-in opens or closes; undefined if none will. */
function nextChangeIn(study: Study, now: number): number | undefined {
  const changes = study.checkIns.flatMap((c) =>
    c.status === 'upcoming'
      ? [Date.parse(c.scheduledAt)]
      : c.status === 'available' && c.closesAt
        ? [Date.parse(c.closesAt)]
        : [],
  );
  if (!changes.length) return undefined;
  const wait = Math.min(...changes) - now;
  // Already past by this phone's clock, but the status has not changed: the
  // server's clock is behind, or the last refresh failed.
  return wait <= 0 ? RETRY_MS : Math.min(wait + MARGIN_MS, MAX_DELAY_MS);
}

/**
 * Keeps check-ins on screen up to date: refreshes when the next one opens or
 * closes, and when the participant comes back to the app. Phones pause
 * timers in the background, and reopening the app from a Home Screen icon
 * can bring back an old page, so the timer alone is not enough.
 */
export function useStudyRefresh(
  study: Study | undefined,
  refresh: () => Promise<void>,
) {
  useEffect(() => {
    if (!study) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    function schedule() {
      const delay = nextChangeIn(study!, Date.now());
      if (delay === undefined) return;
      timer = setTimeout(() => {
        // New data replaces `study` and restarts this effect. If the refresh
        // failed, `study` is unchanged, so try again.
        void refresh().then(() => {
          if (active) schedule();
        });
      }, delay);
    }
    schedule();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [study, refresh]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    // Only when the browser restores a kept page; a first load has just
    // fetched its data.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [refresh]);
}
