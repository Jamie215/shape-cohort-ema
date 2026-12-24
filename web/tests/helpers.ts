import { demoQuestionnaire } from '../src/data/configApi';
import { TestConfig } from '../src/data/testConfig';
import { Submission } from '../src/domain/models';

/** Fictional participant on day 3 (6 October 2026) of a daytime burst. */
export const testConfig: TestConfig = {
  participant: {
    id: 'test-alex',
    firstName: 'Alex',
    email: 'alex@example.com',
    reminders: true,
    checkInTimes: { 1: '08:00', 2: '13:00', 3: '20:00' },
  },
  burst: { id: 'test-burst', totalDays: 7, startDate: '2026-10-04' },
  completed: ['day1-slot1', 'day1-slot2', 'day2-slot1', 'day3-slot1'],
  simulate: { latencyMs: 0 },
};

/** Local time in Toronto (the test time zone). */
export const clock = (local: string) => () => new Date(local);

/** 13:30 on day 3: the second check-in is open. */
export const dayThreeAfternoon = clock('2026-10-06T13:30');

export const allAnswers = Object.fromEntries(
  demoQuestionnaire.steps.flat().map((q) => [q.id, q.options[0]!]),
);

export const submission: Submission = {
  checkInId: 'day3-slot2',
  studyDay: 3,
  slot: 2,
  scheduledAt: '2026-10-06T17:00:00.000Z', // 13:00 in Toronto
  timeZone: 'America/Toronto',
  questionnaireVersion: demoQuestionnaire.version,
  answers: allAnswers,
  idempotencyKey: 'attempt-1',
};

export function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}
