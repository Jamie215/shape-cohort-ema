// Runs in America/Toronto (set in vite.config.ts), which has daylight saving.
import { describe, expect, test } from 'vitest';
import { localClockTime } from '../src/domain/checkInTimes';
import {
  BurstPlan,
  addDays,
  currentDay,
  fixOpenedCheckIns,
  scheduleBurst,
  scheduleDay,
  statusAt,
} from '../src/domain/schedule';

const daytime: BurstPlan = {
  startDate: '2026-10-04',
  totalDays: 7,
  times: { 1: '08:00', 2: '13:00', 3: '20:00' },
};
const overnight: BurstPlan = {
  ...daytime,
  times: { 1: '22:00', 2: '02:00', 3: '08:00' },
};
const iso = (d: Date) => d.toISOString();

test('the tests run in a time zone with daylight saving', () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(
    'America/Toronto',
  );
});

describe('days and times', () => {
  test('places a daytime schedule on the right local dates', () => {
    expect(scheduleDay(daytime, 3).map((c) => iso(c.opensAt))).toEqual([
      '2026-10-06T12:00:00.000Z',
      '2026-10-06T17:00:00.000Z',
      '2026-10-07T00:00:00.000Z', // 20:00 EDT
    ]);
    expect(scheduleBurst(daytime)).toHaveLength(21);
    expect(scheduleDay(daytime, 7)[0]!.id).toBe('day7-slot1');
  });

  test('moves check-ins after midnight to the next calendar date', () => {
    const day1 = scheduleDay(overnight, 1);
    expect(day1.map((c) => c.opensAt.toDateString())).toEqual([
      'Sun Oct 04 2026',
      'Mon Oct 05 2026',
      'Mon Oct 05 2026',
    ]);
    expect(day1.map((c) => localClockTime(c.opensAt))).toEqual([
      '22:00',
      '02:00',
      '08:00',
    ]);
    // Day 2 starts the next evening, not the next morning.
    expect(scheduleDay(overnight, 2)[0]!.opensAt.toDateString()).toBe(
      'Mon Oct 05 2026',
    );
  });

  test('a check-in exactly at midnight belongs to the day that started before it', () => {
    const plan = { ...daytime, times: { 1: '18:00', 2: '00:00', 3: '06:00' } };
    const [, midnight] = scheduleDay(plan, 1);
    expect(midnight!.opensAt.toDateString()).toBe('Mon Oct 05 2026');
    expect(localClockTime(midnight!.opensAt)).toBe('00:00');
  });

  test('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('daylight saving', () => {
  test('spring forward: a time that does not exist moves one hour later', () => {
    // 14 March 2027: clocks jump from 02:00 to 03:00 in Toronto.
    const plan: BurstPlan = {
      startDate: '2027-03-13',
      totalDays: 2,
      times: { 1: '00:30', 2: '02:30', 3: '12:00' },
    };
    const [first, second, third] = scheduleDay(plan, 2);
    expect(localClockTime(second!.opensAt)).toBe('03:30');
    // Still a real two hours after the first check-in.
    expect(second!.opensAt.getTime() - first!.opensAt.getTime()).toBe(
      2 * 3600_000,
    );
    expect(localClockTime(third!.opensAt)).toBe('12:00');
  });

  test('fall back: local times stay the same; the day is 25 hours long', () => {
    // 7 November 2027: clocks go back from 02:00 to 01:00 in Toronto.
    const plan: BurstPlan = { ...daytime, startDate: '2027-11-06' };
    const day1 = scheduleDay(plan, 1)[0]!;
    const day2 = scheduleDay(plan, 2)[0]!;
    expect(localClockTime(day2.opensAt)).toBe('08:00');
    expect(iso(day1.opensAt)).toBe('2027-11-06T12:00:00.000Z'); // EDT
    expect(iso(day2.opensAt)).toBe('2027-11-07T13:00:00.000Z'); // EST
    expect(day2.opensAt.getTime() - day1.opensAt.getTime()).toBe(25 * 3600_000);
  });

  test('fall back: a repeated time uses its first occurrence', () => {
    const plan: BurstPlan = {
      startDate: '2027-11-06',
      totalDays: 2,
      times: { 1: '01:30', 2: '11:00', 3: '18:00' },
    };
    // 01:30 EDT (UTC-4), not the second 01:30 an hour later in EST.
    expect(iso(scheduleDay(plan, 2)[0]!.opensAt)).toBe(
      '2027-11-07T05:30:00.000Z',
    );
  });
});

describe('status and current day', () => {
  const [first] = scheduleDay(daytime, 3);
  const at = (local: string) => new Date(local);

  test('a check-in opens on time and closes after its 2-hour window', () => {
    const none = new Set<string>();
    expect(statusAt(first!, at('2026-10-06T07:59'), none)).toBe('upcoming');
    expect(statusAt(first!, at('2026-10-06T08:00'), none)).toBe('available');
    expect(statusAt(first!, at('2026-10-06T09:59'), none)).toBe('available');
    expect(statusAt(first!, at('2026-10-06T10:00'), none)).toBe('missed');
    expect(
      statusAt(first!, at('2026-10-06T10:00'), new Set(['day3-slot1'])),
    ).toBe('completed');
  });

  test('shows a day until its last window closes', () => {
    expect(currentDay(daytime, at('2026-10-01T12:00'))).toBe(1); // before start
    expect(currentDay(daytime, at('2026-10-06T21:59'))).toBe(3);
    expect(currentDay(daytime, at('2026-10-06T22:00'))).toBe(4);
    expect(currentDay(daytime, at('2026-12-01T12:00'))).toBe(7); // after end
  });

  test('overnight: the morning check-in still belongs to the previous evening’s day', () => {
    // Day 1 = 22:00 Sun, 02:00 Mon, 08:00 Mon (open until 10:00).
    expect(currentDay(overnight, at('2026-10-05T09:00'))).toBe(1);
    expect(currentDay(overnight, at('2026-10-05T10:00'))).toBe(2);
  });

  test('changing times keeps check-ins that already opened or were completed', () => {
    const now = at('2026-10-06T13:30'); // day 3, second check-in open
    const fixed = fixOpenedCheckIns(daytime, now, new Set(['day4-slot1']));
    const moved: BurstPlan = {
      ...daytime,
      fixed,
      times: { 1: '09:00', 2: '14:00', 3: '21:00' },
    };
    const day3 = scheduleDay(moved, 3).map((c) => localClockTime(c.opensAt));
    expect(day3).toEqual(['08:00', '13:00', '21:00']);
    const day4 = scheduleDay(moved, 4).map((c) => localClockTime(c.opensAt));
    expect(day4).toEqual(['08:00', '14:00', '21:00']);
  });
});
