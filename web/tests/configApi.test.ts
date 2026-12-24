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

  test('serves each check-in’s closing time', async () => {
    const study = await api().getStudy();
    expect(study.checkIns.map((c) => localClockTime(c.closesAt!))).toEqual([
      '12:55',
      '19:55',
      '22:00',
    ]);
  });

  test('statuses follow the clock', async () => {
    const open = await api({ now: clock('2026-10-06T19:54') }).getStudy();
    expect(open.checkIns[1]!.status).toBe('available');
    const study = await api({ now: clock('2026-10-06T19:55') }).getStudy();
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

  describe('a burst that opens now', () => {
    const openNow = {
      ...testConfig,
      burst: { id: 'b', totalDays: 7, startDaysAgo: 2, opensNow: true },
      // One answer on day 1: a burst only reaches day 3 once it has started.
      completed: ['day1-slot1'],
    };
    const statusesAt = async (time: string) => {
      const a = createConfigApi(openNow, { now: clock(time) });
      const study = await a.getStudy();
      return { a, study, participant: await a.getParticipant() };
    };

    test.each([
      ['in the morning', '2026-10-06T09:00', '08:50'],
      ['late at night', '2026-10-06T23:30', '23:20'],
      ['just after midnight', '2026-10-07T00:05', '23:55'],
      ['on the day clocks go back', '2026-11-01T01:30', '01:20'],
      ['on the day clocks go forward', '2026-03-08T03:05', '01:55'],
    ])('has the first check-in open %s', async (_, time, first) => {
      const { a, study, participant } = await statusesAt(time);
      expect(study.day).toBe(3);
      expect(study.checkIns.map((c) => c.status)).toEqual([
        'available',
        'upcoming',
        'upcoming',
      ]);
      expect(participant.checkInTimes?.[1]).toBe(first);
      await expect(a.getQuestionnaire('day3-slot1')).resolves.toBeTruthy();
    });

    test('keeps its times on reload, and starts again from now on reset', async () => {
      const storage = memoryStorage();
      const options = { storage, now: clock('2026-10-06T09:00') };
      await createConfigApi(openNow, options).submit({
        ...submission,
        checkInId: 'day3-slot1',
        slot: 1,
        scheduledAt: '2026-10-06T12:50:00.000Z', // 08:50 in Toronto
      });
      const later = { storage, now: clock('2026-10-06T10:00') };
      const reloaded = createConfigApi(openNow, later);
      expect((await reloaded.getParticipant()).checkInTimes?.[1]).toBe('08:50');
      reloaded.reset();
      expect((await reloaded.getParticipant()).checkInTimes?.[1]).toBe('09:50');
      expect((await reloaded.getStudy()).checkIns[0]!.status).toBe('available');
    });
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

  test('refuses answers whose study day or time do not match the check-in', async () => {
    const a = api();
    for (const wrong of [
      { studyDay: 2 },
      { slot: 1 as const },
      { scheduledAt: '2026-10-05T17:00:00.000Z' },
    ])
      await expect(a.submit({ ...submission, ...wrong })).rejects.toMatchObject(
        { code: 'conflict' },
      );
    // The same moment written with another UTC offset does match.
    await a.submit({
      ...submission,
      scheduledAt: '2026-10-06T13:00:00-04:00',
    });
    expect((await a.getStudy()).completedInBurst).toBe(5);
  });

  test('answers left open overnight are not saved to the next day 1', async () => {
    // Before the burst starts, the check-in ID "day1-slot2" is used again
    // each day, so only its scheduled time tells the days apart.
    let time = '2026-10-05T13:30';
    const a = createConfigApi(
      { ...testConfig, completed: [] },
      { now: () => new Date(time) },
    );
    const old = (await a.getStudy()).checkIns[1]!;
    time = '2026-10-06T13:30';
    await expect(
      a.submit({
        ...submission,
        checkInId: old.id,
        studyDay: 1,
        scheduledAt: old.scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect((await a.getStudy()).completedInBurst).toBe(0);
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
    // Closer together than the minimum gap.
    await expect(
      a.setCheckInTimes({ 1: '08:00', 2: '09:00', 3: '20:00' }),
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

  test('the burst starts at the first completed check-in', async () => {
    // Set to start on 4 October, but nobody has answered by the 6th.
    let time = '2026-10-06T13:30';
    const storage = memoryStorage();
    const make = () =>
      createConfigApi(
        { ...testConfig, completed: [] },
        { now: () => new Date(time), storage },
      );
    const a = make();
    const before = await a.getStudy();
    expect(before.day).toBe(1);
    expect(before.checkIns.map((c) => c.status)).toEqual([
      'missed',
      'available',
      'upcoming',
    ]);
    await a.submit({
      ...submission,
      checkInId: 'day1-slot2',
      studyDay: 1,
    });
    // Day 1 is now locked to 6 October, also after a reload.
    time = '2026-10-07T09:00';
    for (const api of [a, make()]) {
      const study = await api.getStudy();
      expect([study.day, study.completedInBurst]).toEqual([2, 1]);
    }
    time = '2026-10-12T21:00';
    expect((await a.getStudy()).day).toBe(7);
  });

  test('times saved before the burst starts apply after unanswered days', async () => {
    let time = '2026-10-04T13:30';
    const a = createConfigApi(
      { ...testConfig, completed: [] },
      { now: () => new Date(time) },
    );
    await a.setCheckInTimes({ 1: '09:00', 2: '14:00', 3: '21:00' });
    time = '2026-10-06T07:00';
    const study = await a.getStudy();
    expect(study.day).toBe(1);
    expect(study.checkIns.map((c) => localClockTime(c.scheduledAt))).toEqual([
      '09:00',
      '14:00',
      '21:00',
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
