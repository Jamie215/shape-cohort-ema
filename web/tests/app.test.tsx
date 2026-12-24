import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { ShapeEmaApp } from '../src/App';
import { createConfigApi, demoQuestionnaire } from '../src/data/configApi';
import { EmaApi, ReminderChannel } from '../src/data/contracts';
import { TestConfig } from '../src/data/testConfig';
import { AppError, CheckInStatus, Receipt } from '../src/domain/models';
import { dayThreeAfternoon, testConfig } from './helpers';

function setup(
  overrides: Partial<EmaApi> = {},
  props: Partial<Parameters<typeof ShapeEmaApp>[0]> = {},
  config: TestConfig = testConfig,
) {
  const base = createConfigApi(config, { now: dayThreeAfternoon });
  const api: EmaApi = {
    getParticipant: vi.fn(base.getParticipant),
    getStudy: vi.fn(base.getStudy),
    getQuestionnaire: vi.fn(base.getQuestionnaire),
    submit: vi.fn(base.submit),
    setReminders: vi.fn(base.setReminders),
    setCheckInTimes: vi.fn(base.setCheckInTimes),
    ...overrides,
  };
  const user = userEvent.setup();
  render(<ShapeEmaApp api={api} {...props} />);
  return { api, user };
}

async function answerAll(user: ReturnType<typeof userEvent.setup>) {
  for (const [i, step] of demoQuestionnaire.steps.entries()) {
    for (const question of step)
      await user.click(
        within(screen.getByRole('group', { name: question.label })).getByRole(
          'radio',
          { name: question.options[0]! },
        ),
      );
    if (i < demoQuestionnaire.steps.length - 1)
      await user.click(screen.getByRole('button', { name: 'Continue' }));
  }
}

async function openCheckIn(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: /Start second check-in/ }),
  );
  await screen.findByRole('radio', { name: 'Mild pain' });
}

describe('Home', () => {
  test('shows burst progress and today’s check-ins without taking focus', async () => {
    setup();
    expect(await screen.findByText('Day 3 of 7')).toBeInTheDocument();
    expect(
      screen.getByText('4 of 21 check-ins this burst'),
    ).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
    // The circle counts today's check-ins; the bar shows the burst day.
    expect(
      screen.getByRole('img', { name: 'Today: 1 of 3 check-ins completed' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Study day 3 of 7' }),
    ).toHaveAttribute('aria-valuenow', '3');
    expect(
      screen.getByRole('button', { name: 'Start second check-in, 1:00 PM' }),
    ).toBeInTheDocument();
    // The host page keeps focus on first load.
    expect(document.activeElement).toBe(document.body);
  });

  test('a failed load offers Try again', async () => {
    const getStudy = vi
      .fn()
      .mockRejectedValueOnce(new AppError('network', 'Could not load.'));
    const { user } = setup({ getStudy });
    expect(await screen.findByText('Could not load.')).toBeInTheDocument();
    getStudy.mockResolvedValue({
      id: 's',
      day: 1,
      totalDays: 7,
      completedInBurst: 0,
      checkIns: [],
    });
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByText('No check-ins scheduled today.'),
    ).toBeInTheDocument();
  });

  test('the circle colours each check-in by its status', async () => {
    const at = (slot: 1 | 2 | 3, status: CheckInStatus) => ({
      id: `c${slot}`,
      slot,
      scheduledAt: `2026-10-08T0${slot + 7}:00:00-04:00`,
      closesAt: `2026-10-08T0${slot + 7}:55:00-04:00`,
      status,
    });
    const getStudy = vi.fn().mockResolvedValue({
      id: 's',
      day: 5,
      totalDays: 7,
      completedInBurst: 10,
      checkIns: [at(1, 'completed'), at(2, 'missed'), at(3, 'upcoming')],
    });
    setup({ getStudy });
    const donut = await screen.findByRole('img', {
      name: 'Today: 1 of 3 check-ins completed',
    });
    const segments = donut.querySelectorAll('circle');
    expect([...segments].map((s) => s.getAttribute('class'))).toEqual([
      'se-donut__seg se-donut__seg--completed',
      'se-donut__seg se-donut__seg--missed',
      'se-donut__seg se-donut__seg--upcoming',
    ]);
    const track = screen.getByRole('progressbar', { name: 'Study day 5 of 7' });
    expect(
      [...track.children].map((s) =>
        s.className.replace('se-daytrack__seg ', ''),
      ),
    ).toEqual([
      ...Array(4).fill('se-daytrack__seg--past'),
      'se-daytrack__seg--today',
      'se-daytrack__seg--future',
      'se-daytrack__seg--future',
    ]);
  });

  test('with no check-ins today there is no circle', async () => {
    const getStudy = vi.fn().mockResolvedValue({
      id: 's',
      day: 2,
      totalDays: 7,
      completedInBurst: 3,
      checkIns: [],
    });
    setup({ getStudy });
    expect(
      await screen.findByText('No check-ins scheduled today.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: /^Today:/ }),
    ).not.toBeInTheDocument();
  });

  describe('next step', () => {
    // Fixed times 8:00 AM, 1:00 PM and 8:00 PM, as in the test account.
    const times = { 1: '08:00', 2: '13:00', 3: '20:00' } as const;
    const closes = { 1: '12:55', 2: '19:55', 3: '22:00' } as const;
    const study = (day: number, statuses: CheckInStatus[]) => ({
      id: 's',
      day,
      totalDays: 7,
      completedInBurst: statuses.filter((x) => x === 'completed').length,
      checkIns: statuses.map((status, i) => {
        const slot = (i + 1) as 1 | 2 | 3;
        return {
          id: `c${slot}`,
          slot,
          scheduledAt: `2026-10-06T${times[slot]}:00-04:00`,
          closesAt: `2026-10-06T${closes[slot]}:00-04:00`,
          status,
        };
      }),
    });
    const show = (day: number, statuses: CheckInStatus[]) =>
      setup({ getStudy: vi.fn().mockResolvedValue(study(day, statuses)) });

    test('an open check-in says when it closes', async () => {
      setup();
      expect(
        await screen.findByText('Second check-in is open until 7:55 PM'),
      ).toBeInTheDocument();
    });

    test('between check-ins, names the next one', async () => {
      show(3, ['completed', 'missed', 'upcoming']);
      expect(
        await screen.findByText('Next: third check-in at 8:00 PM'),
      ).toBeInTheDocument();
    });

    test('after the last check-in of a day', async () => {
      show(3, ['completed', 'missed', 'completed']);
      expect(
        await screen.findByText('No more check-ins today'),
      ).toBeInTheDocument();
    });

    test('on the last day, only the finished message', async () => {
      show(7, ['completed', 'missed', 'completed']);
      expect(
        await screen.findByText(/You have finished this burst/),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('No more check-ins today'),
      ).not.toBeInTheDocument();
    });
  });

  test('before the burst starts, the card says when it starts', async () => {
    setup(
      {},
      {},
      {
        ...testConfig,
        burst: { ...testConfig.burst, startDate: '2026-10-08' },
        completed: [],
      },
    );
    expect(
      await screen.findByText('Starts Thursday, October 8'),
    ).toBeInTheDocument();
    expect(screen.getByText('First check-in at 8:00 AM')).toBeInTheDocument();
    expect(screen.queryByText(/Day 1 of 7/)).not.toBeInTheDocument();
    // No "today" circle, no day marked, and no second notice saying the same.
    expect(
      screen.queryByRole('img', { name: /^Today:/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Burst not started, 7 days' }),
    ).toHaveAttribute('aria-valuenow', '0');
    expect(screen.queryByText(/Your burst starts on/)).not.toBeInTheDocument();
    expect(screen.queryByText(/check-ins this burst/)).not.toBeInTheDocument();
    // The day-1 guide card still shows.
    expect(screen.getByText('New to the study?')).toBeInTheDocument();
  });

  test('an ended session tells the host once', async () => {
    const onSessionExpired = vi.fn();
    setup(
      { getStudy: vi.fn().mockRejectedValue(new AppError('auth', 'Ended')) },
      { onSessionExpired },
    );
    expect(
      await screen.findByText(/Your session has ended/),
    ).toBeInTheDocument();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });
});

describe('Help', () => {
  const dayOne: TestConfig = {
    ...testConfig,
    burst: { ...testConfig.burst, startDate: '2026-10-06' },
    completed: [],
  };

  test('Help is a tab, and Home no longer carries the guide', async () => {
    const { user } = setup({}, { studyVideoUrl: 'https://example.com/v.mp4' });
    await screen.findByText('Day 3 of 7');
    expect(screen.queryByText('New to the study?')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Play study guide video' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Help' }));
    expect(
      await screen.findByRole('heading', { name: 'Help' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Play study guide video' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Help' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(await screen.findByText('Day 3 of 7')).toBeInTheDocument();
  });

  test('on day 1, before any check-in, Home points to the guide', async () => {
    const { user } = setup({}, {}, dayOne);
    expect(await screen.findByText('New to the study?')).toBeInTheDocument();
    // Day 1 with nothing done: an empty circle and the first day marked.
    expect(
      screen.getByRole('img', { name: 'Today: 0 of 3 check-ins completed' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Study day 1 of 7' }),
    ).toHaveAttribute('aria-valuenow', '1');
    // No video address: the card does not promise a video.
    expect(screen.queryByText(/video/)).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Open the study guide' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Help' }),
    ).toBeInTheDocument();
  });

  test('the day-1 card goes once the first check-in is done', async () => {
    setup({}, {}, { ...dayOne, completed: ['day1-slot1'] });
    expect(await screen.findByText('Day 1 of 7')).toBeInTheDocument();
    expect(screen.queryByText('New to the study?')).not.toBeInTheDocument();
  });
});

describe('questionnaire', () => {
  test('gates each step, keeps answers on Back, saves once and confirms', async () => {
    const { api, user } = setup();
    await openCheckIn(user);
    // Focus moves to the new screen's heading for screen readers.
    expect(
      screen.getByRole('heading', { name: 'Second check-in' }),
    ).toHaveFocus();
    const next = () => screen.getByRole('button', { name: 'Continue' });
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Mild pain' }));
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Hands' }));
    await user.click(next());
    expect(
      screen.getByRole('progressbar', { name: 'Step 2 of 3' }),
    ).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Back' })[1]!);
    expect(screen.getByRole('radio', { name: 'Mild pain' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Hands' })).toBeChecked();
    await user.click(next());
    await user.click(screen.getByRole('radio', { name: 'Good' }));
    await user.click(screen.getByRole('radio', { name: 'Walking' }));
    await user.click(next());
    await user.click(screen.getByRole('radio', { name: 'Good' }));
    await user.click(screen.getByRole('radio', { name: 'A little' }));

    let resolve!: (receipt: Receipt) => void;
    vi.mocked(api.submit).mockReturnValueOnce(
      new Promise<Receipt>((r) => {
        resolve = r;
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Submit check-in' }));
    expect(screen.getByRole('button', { name: 'Please wait…' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Please wait…' }));
    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Check-in complete!')).not.toBeInTheDocument();
    await act(async () =>
      resolve({ id: 'saved', completedAt: '2026-10-06T17:35:00Z' }),
    );
    expect(await screen.findByText('Check-in complete!')).toBeInTheDocument();
    expect(api.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        checkInId: 'day3-slot2',
        // The study day and time, for analysis.
        studyDay: 3,
        slot: 2,
        scheduledAt: '2026-10-06T17:00:00.000Z',
        timeZone: 'America/Toronto',
        answers: expect.objectContaining({
          pain: 'Mild pain',
          impact: 'A little',
        }),
      }),
    );
  });

  test('after saving, Home shows the check-in as completed', async () => {
    const { user } = setup();
    await openCheckIn(user);
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit check-in' }));
    expect(await screen.findByText('What’s next?')).toBeInTheDocument();
    expect(await screen.findByText('Third check-in')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Home' }));
    expect(
      await screen.findByText('5 of 21 check-ins this burst'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Completed')).toHaveLength(2);
  });

  test('a failed submission keeps answers and retries with the same key', async () => {
    const submit = vi
      .fn()
      .mockRejectedValue(
        new AppError('network', 'Unable to save. Please try again.'),
      );
    const { user } = setup({ submit });
    await openCheckIn(user);
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit check-in' }));
    expect(
      await screen.findByText('Unable to save. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Not at all' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Submit check-in' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    // The whole submission is the same, so the server can recognise it.
    expect(submit.mock.calls[1]![0]).toEqual(submit.mock.calls[0]![0]);
  });

  test('a check-in that closes while answering offers only the way Home', async () => {
    const submit = vi
      .fn()
      .mockRejectedValue(
        new AppError('conflict', 'This check-in is no longer available.'),
      );
    const { user } = setup({ submit });
    await openCheckIn(user);
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit check-in' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This check-in is no longer available.');
    expect(alert).toHaveTextContent('These answers were not saved.');
    // Nothing left to submit, so no buttons that cannot work, and no warning
    // about losing answers.
    expect(
      screen.queryByRole('button', { name: 'Submit check-in' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Back to Home' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Day 3 of 7')).toBeInTheDocument();
  });

  test('a check-in that closed before it was opened offers the way Home', async () => {
    const { user } = setup({
      getQuestionnaire: vi
        .fn()
        .mockRejectedValue(
          new AppError('conflict', 'This check-in is not available.'),
        ),
    });
    await user.click(
      await screen.findByRole('button', { name: /Start second check-in/ }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This check-in is not available.');
    expect(alert).not.toHaveTextContent('not saved');
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Home' }));
    expect(await screen.findByText('Day 3 of 7')).toBeInTheDocument();
  });

  test('leaving with answers asks first, and the page warns before closing', async () => {
    const { user } = setup();
    await openCheckIn(user);
    await user.click(screen.getByRole('radio', { name: 'Mild pain' }));
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);

    await user.click(screen.getAllByRole('button', { name: 'Back' })[0]!);
    const dialog = screen.getByRole('dialog', { name: 'Leave this check-in?' });
    await user.click(
      within(dialog).getByRole('button', { name: 'Keep answering' }),
    );
    expect(screen.getByRole('radio', { name: 'Mild pain' })).toBeChecked();
    await user.click(screen.getAllByRole('button', { name: 'Back' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Discard answers' }));
    expect(await screen.findByText('Day 3 of 7')).toBeInTheDocument();
  });

  test('leaving without answers needs no question', async () => {
    const { user } = setup();
    await openCheckIn(user);
    await user.click(screen.getAllByRole('button', { name: 'Back' })[0]!);
    expect(await screen.findByText('Day 3 of 7')).toBeInTheDocument();
  });
});

describe('Profile', () => {
  const remindersOff: TestConfig = {
    ...testConfig,
    participant: { ...testConfig.participant, reminders: false },
  };

  async function openProfile(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText('Day 3 of 7');
    await user.click(screen.getByRole('button', { name: 'Profile' }));
    await screen.findByText('Check-in times');
  }

  test('times are checked before saving; failures keep changes; Cancel resets', async () => {
    const setCheckInTimes = vi.fn().mockRejectedValue(new Error('offline'));
    const { user } = setup({ setCheckInTimes });
    await openProfile(user);
    const second = screen.getByLabelText('Second check-in time');
    await user.clear(second);
    await user.type(second, '07:00');
    await user.click(screen.getByRole('button', { name: 'Save times' }));
    expect(setCheckInTimes).not.toHaveBeenCalled();
    expect(screen.getByText(/at least 2 hours apart/)).toBeInTheDocument();
    await user.clear(second);
    await user.type(second, '14:30');
    await user.click(screen.getByRole('button', { name: 'Save times' }));
    await waitFor(() =>
      expect(setCheckInTimes).toHaveBeenCalledWith({
        1: '08:00',
        2: '14:30',
        3: '20:00',
      }),
    );
    expect(
      await screen.findByText('Something went wrong. Please try again.'),
    ).toBeInTheDocument();
    expect(second).toHaveValue('14:30');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(second).toHaveValue('13:00');
  });

  test('saved times update the participant', async () => {
    const { user, api } = setup();
    await openProfile(user);
    const third = screen.getByLabelText('Third check-in time');
    await user.clear(third);
    await user.type(third, '21:00');
    await user.click(screen.getByRole('button', { name: 'Save times' }));
    expect(
      await screen.findByText('Check-in time preferences saved.'),
    ).toBeInTheDocument();
    expect((await api.getParticipant()).checkInTimes?.[3]).toBe('21:00');
    expect(screen.getByRole('button', { name: 'Save times' })).toBeDisabled();
  });

  test('turning reminders on registers this device first', async () => {
    const channel: ReminderChannel = {
      supported: () => true,
      enable: vi.fn().mockResolvedValue(undefined),
      disable: vi.fn().mockResolvedValue(undefined),
    };
    const { user, api } = setup({}, { reminders: channel }, remindersOff);
    await openProfile(user);
    const toggle = screen.getByRole('switch', { name: /Reminders/ });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(
      await screen.findByText('Reminders are on for this device.'),
    ).toBeInTheDocument();
    expect(channel.enable).toHaveBeenCalledTimes(1);
    expect(api.setReminders).toHaveBeenLastCalledWith(true);
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await screen.findByText('Reminders are off.');
    expect(channel.disable).toHaveBeenCalledTimes(1);
  });

  test('if notifications are blocked, the preference stays off and says why', async () => {
    const channel: ReminderChannel = {
      supported: () => true,
      enable: vi
        .fn()
        .mockRejectedValue(
          new AppError('permission', 'Notifications are turned off.'),
        ),
      disable: vi.fn(),
    };
    const { user, api } = setup({}, { reminders: channel }, remindersOff);
    await openProfile(user);
    await user.click(screen.getByRole('switch', { name: /Reminders/ }));
    expect(
      await screen.findByText('Notifications are turned off.'),
    ).toBeInTheDocument();
    expect(api.setReminders).not.toHaveBeenCalled();
    expect(screen.getByRole('switch', { name: /Reminders/ })).not.toBeChecked();
  });
});
