import { describe, expect, test } from 'vitest';
import { createConfigApi } from '../src/data/configApi';
import { isParticipant, isStudy } from '../src/data/decoders';
import { localClockTime } from '../src/domain/checkInTimes';
import {
  clock,
  dayThreeAfternoon,
  memoryStorage,
  submission,
  testConfig,
} from './helpers';

const api = (options = {}) =>
  createConfigApi(testConfig, { now: dayThreeAfternoon, ...options });

describe('reading', () => {
  test('serves data that passes the same checks as EmPOWER’s will', async () => {
    const a = api();
    expect(isParticipant(await a.getParticipant())).toBe(true);
    const study = await a.getStudy();
    expect(isStudy(study)).toBe(true);
    expect(study.day).toBe(3);
    expect(study.completedInBurst).toBe(4);
    expect(study.checkIns.map((c) => c.status)).toEqual([
      'completed',
      'available',
      'upcoming',
    ]);
  });

  test('statuses follow the clock', async () => {
    const study = await api({ now: clock('2026-10-06T15:30') }).getStudy();
    expect(study.checkIns.map((c) => c.status)).toEqual([
      'completed',
      'missed',
      'upcoming',
    ]);
  });

  test('a burst given as days ago starts relative to today', async () => {
    const config = {
      ...testConfig,
      burst: { id: 'b', totalDays: 7, startDaysAgo: 2 },
    };
    const study = await createConfigApi(config, {
      now: dayThreeAfternoon,
    }).getStudy();
    expect(study.day).toBe(3);
  });

  test('rejects an invalid configuration with the reasons', () => {
    expect(() =>
      createConfigApi({ ...testConfig, completed: ['monday'] }),
    ).toThrow('completed must be a list of check-in IDs');
  });
});

describe('writing', () => {
  test('a submission completes the check-in and counts towards the burst', async () => {
    const a = api();
    const receipt = await a.submit(submission);
    const study = await a.getStudy();
    expect(study.checkIns[1]!.status).toBe('completed');
    expect(study.completedInBurst).toBe(5);
    // Saved once: the same key and answers return the original receipt.
    expect(await a.submit(submission)).toEqual(receipt);
    await expect(a.getQuestionnaire('day3-slot2')).rejects.toMatchObject({
      code: 'conflict',
    });
    await expect(
      a.submit({ ...submission, idempotencyKey: 'another-key' }),
    ).rejects.toMatchObject({ code: 'conflict' });
    await expect(
      a.submit({
        ...submission,
        answers: { ...submission.answers, pain: 'Mild pain' },
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
  });

  test('only open check-ins can be answered', async () => {
    const a = api();
    await expect(a.getQuestionnaire('day3-slot3')).rejects.toMatchObject({
      code: 'conflict',
    });
    await expect(
      a.submit({ ...submission, checkInId: 'day3-slot3' }),
    ).rejects.toMatchObject({ code: 'conflict' });
    await expect(a.getQuestionnaire('day3-slot2')).resolves.toBeTruthy();
  });

  test('rejects incomplete answers and an old questionnaire version', async () => {
    const a = api();
    await expect(
      a.submit({ ...submission, answers: {} }),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      a.submit({ ...submission, questionnaireVersion: 'old' }),
    ).rejects.toMatchObject({ code: 'conflict' });
  });

  test('a failed submission leaves the check-in open', async () => {
    const a = createConfigApi(
      { ...testConfig, simulate: { latencyMs: 0, submitError: true } },
      { now: dayThreeAfternoon },
    );
    await expect(a.submit(submission)).rejects.toMatchObject({
      code: 'network',
    });
    expect((await a.getStudy()).checkIns[1]!.status).toBe('available');
  });

  test('new times move only check-ins that are not open yet', async () => {
    const a = api();
    await expect(
      a.setCheckInTimes({ 1: '25:00', 2: '13:00', 3: '20:00' }),
    ).rejects.toMatchObject({ code: 'validation' });
    const times = { 1: '09:00', 2: '14:30', 3: '21:00' } as const;
    expect((await a.setCheckInTimes(times)).checkInTimes).toEqual(times);
    expect((await a.getParticipant()).checkInTimes).toEqual(times);
    const today = (await a.getStudy()).checkIns.map((c) =>
      localClockTime(c.scheduledAt),
    );
    // Completed 08:00 and open 13:00 keep their time; 20:00 moves to 21:00.
    expect(today).toEqual(['08:00', '13:00', '21:00']);
  });

  test('switching to night-shift times takes effect from the next day not yet started', async () => {
    // 23:00 on day 4: today's daytime check-ins have all opened and closed,
    // so they keep their times; the new overnight times start with day 5.
    const a = createConfigApi(testConfig, { now: clock('2026-10-07T23:00') });
    await a.setCheckInTimes({ 1: '22:00', 2: '02:00', 3: '08:00' });
    const study = await a.getStudy();
    expect(study.day).toBe(5);
    expect(
      study.checkIns.map((c) =>
        new Date(c.scheduledAt).toString().slice(0, 21),
      ),
    ).toEqual([
      'Thu Oct 08 2026 22:00',
      'Fri Oct 09 2026 02:00',
      'Fri Oct 09 2026 08:00',
    ]);
  });

  test('reminder preference round trip', async () => {
    const a = api();
    expect((await a.setReminders(false)).reminders).toBe(false);
    expect((await a.getParticipant()).reminders).toBe(false);
  });

  test('changes survive a reload through storage, until reset', async () => {
    const storage = memoryStorage();
    await api({ storage }).submit(submission);
    const reloaded = api({ storage });
    expect((await reloaded.getStudy()).completedInBurst).toBe(5);
    reloaded.reset();
    expect((await reloaded.getStudy()).completedInBurst).toBe(4);
    expect((await api({ storage }).getStudy()).completedInBurst).toBe(4);
  });
});
