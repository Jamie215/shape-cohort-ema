import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ShapeEmaApp } from '../src/App';
import { createConfigApi } from '../src/data/configApi';
import { AppError } from '../src/domain/models';
import { testConfig } from './helpers';

// The phone's clock and the test server's clock are the same fake clock.
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const minutes = (n: number) => n * 60_000;

async function openHome(local: string) {
  vi.setSystemTime(new Date(local));
  const base = createConfigApi(testConfig);
  const getStudy = vi.fn(base.getStudy);
  const onSessionExpired = vi.fn();
  const { unmount } = render(
    <ShapeEmaApp
      api={{ ...base, getStudy }}
      onSessionExpired={onSessionExpired}
    />,
  );
  await wait(10); // the participant loads, then Home asks for the study
  await wait(10);
  expect(screen.getByText('Day 3 of 7')).toBeInTheDocument();
  expect(getStudy).toHaveBeenCalledTimes(1);
  return { getStudy, onSessionExpired, unmount };
}

/** The participant leaves the app, then comes back to it. */
async function comeBack() {
  const state = vi.spyOn(document, 'visibilityState', 'get');
  state.mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));
  await wait(10);
  state.mockReturnValue('visible');
  fireEvent(document, new Event('visibilitychange'));
  await wait(10);
}

const start = (slot: string) =>
  screen.queryByRole('button', { name: new RegExp(`Start ${slot} check-in`) });

test('a check-in opens and closes while Home stays on screen', async () => {
  const { getStudy } = await openHome('2026-10-06T12:57');
  expect(start('second')).not.toBeInTheDocument();
  await wait(minutes(4)); // 13:01
  expect(start('second')).toBeInTheDocument();
  expect(getStudy).toHaveBeenCalledTimes(2);
  // Nothing changes until 19:55, so nothing more is asked of the server.
  await wait(minutes(6 * 60));
  expect(getStudy).toHaveBeenCalledTimes(2);
  await wait(minutes(55)); // 19:56
  expect(start('second')).not.toBeInTheDocument();
  expect(screen.getByText('Missed')).toBeInTheDocument();
});

test('coming back to the app refreshes Home without a loading screen', async () => {
  const { getStudy } = await openHome('2026-10-06T12:57');
  // Phones pause timers in the background; only the clock moves on.
  vi.setSystemTime(new Date('2026-10-07T08:30'));
  let answer!: () => void;
  const next = getStudy.getMockImplementation()!;
  getStudy.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => (answer = resolve));
    return next();
  });
  await comeBack();
  expect(screen.getByText('Day 3 of 7')).toBeInTheDocument();
  expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
  answer();
  await wait(10);
  expect(screen.getByText('Day 4 of 7')).toBeInTheDocument();
  expect(start('first')).toBeInTheDocument();
});

test('a page restored by the browser’s Back button refreshes too', async () => {
  const { getStudy } = await openHome('2026-10-06T12:57');
  fireEvent(window, new PageTransitionEvent('pageshow', { persisted: false }));
  await wait(10);
  expect(getStudy).toHaveBeenCalledTimes(1);
  fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
  await wait(10);
  expect(getStudy).toHaveBeenCalledTimes(2);
});

test('a failed refresh keeps Home and tries again a minute later', async () => {
  const { getStudy } = await openHome('2026-10-06T12:57');
  getStudy.mockRejectedValueOnce(new AppError('network', 'Offline.'));
  await wait(minutes(3) + 2_000);
  expect(getStudy).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Day 3 of 7')).toBeInTheDocument();
  expect(screen.queryByText('Offline.')).not.toBeInTheDocument();
  await wait(minutes(1));
  expect(start('second')).toBeInTheDocument();
});

test('a session that ended in the meantime tells the host', async () => {
  const { getStudy, onSessionExpired } = await openHome('2026-10-06T12:57');
  getStudy.mockRejectedValueOnce(new AppError('auth', 'Ended'));
  await comeBack();
  expect(screen.getByText(/Your session has ended/)).toBeInTheDocument();
  expect(onSessionExpired).toHaveBeenCalledTimes(1);
});

test('nothing keeps running after the app is removed', async () => {
  const { getStudy, unmount } = await openHome('2026-10-06T12:57');
  unmount();
  await comeBack();
  await wait(minutes(24 * 60));
  expect(getStudy).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
