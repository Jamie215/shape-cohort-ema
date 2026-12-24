import { Participant, Questionnaire } from '../domain/models';
import { checkParticipant, checkQuestionnaire, Checker } from './decoders';

/**
 * A test configuration: one fictional participant's study, written as a JSON
 * file in dev-config/. The config-backed adapter (configApi.ts) serves it
 * through the same EmaApi the real EmPOWER adapter will implement, so the
 * whole app can be developed and tested before EmPOWER's API is linked.
 *
 * Never put real participant data in a test configuration.
 */
export interface TestConfig {
  /** What this configuration is for, shown in the demo picker. */
  description?: string;
  participant: Participant;
  burst: {
    id: string;
    totalDays: number;
    // With no completed check-ins, day 1 below is the earliest it can be: it
    // moves on until a check-in is completed (see startWhenAnswered).
    /** Day 1 as a fixed local date, YYYY-MM-DD. */
    startDate?: string;
    /**
     * Or: day 1 relative to today, so the file never goes out of date.
     * 2 means the burst started two days ago (today is day 3); a negative
     * number means it starts in the future.
     */
    startDaysAgo?: number;
    /**
     * Ignore the participant's check-in times and set them from the moment
     * the configuration is first loaded: the first check-in of the current
     * day opened 10 minutes ago, the others follow 5 and 10 hours later.
     * So there is always a check-in to answer, whatever the time of day.
     * Reset in the demo to start again from the current time.
     */
    opensNow?: boolean;
  };
  /** Check-ins already answered, by ID (day<N>-slot<S>, e.g. day1-slot2). */
  completed: string[];
  /** Questions to serve. Defaults to dev-config/demo-questionnaire.json. */
  questionnaire?: Questionnaire;
  /** Switches for rare situations, to check error screens. */
  simulate?: {
    /** Delay before every answer, in milliseconds. Default 300. */
    latencyMs?: number;
    /** Every study load fails with a network error. */
    loadError?: boolean;
    /** Every submission fails with a network error. */
    submitError?: boolean;
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export const checkTestConfig: Checker = (v, path = 'config') => {
  if (!isObject(v)) return [`${path} must be an object`];
  const problems = checkParticipant(v.participant, `${path}.participant`);
  const burst = v.burst;
  if (!isObject(burst)) problems.push(`${path}.burst must be an object`);
  else {
    if (typeof burst.id !== 'string' || !burst.id)
      problems.push(`${path}.burst.id must be non-empty text`);
    if (!Number.isInteger(burst.totalDays) || Number(burst.totalDays) < 1)
      problems.push(
        `${path}.burst.totalDays must be a whole number of at least 1`,
      );
    const hasDate = burst.startDate !== undefined;
    const hasOffset = burst.startDaysAgo !== undefined;
    if (hasDate === hasOffset)
      problems.push(
        `${path}.burst needs exactly one of startDate or startDaysAgo`,
      );
    if (hasDate && !/^\d{4}-\d{2}-\d{2}$/.test(String(burst.startDate)))
      problems.push(`${path}.burst.startDate must be YYYY-MM-DD`);
    if (hasOffset && !Number.isInteger(burst.startDaysAgo))
      problems.push(`${path}.burst.startDaysAgo must be a whole number`);
    if (burst.opensNow !== undefined && typeof burst.opensNow !== 'boolean')
      problems.push(`${path}.burst.opensNow must be true or false`);
  }
  if (
    !Array.isArray(v.completed) ||
    !v.completed.every((id) => /^day\d+-slot[123]$/.test(String(id)))
  )
    problems.push(
      `${path}.completed must be a list of check-in IDs like "day1-slot2"`,
    );
  if (v.questionnaire !== undefined)
    problems.push(
      ...checkQuestionnaire(v.questionnaire, `${path}.questionnaire`),
    );
  if (v.simulate !== undefined && !isObject(v.simulate))
    problems.push(`${path}.simulate must be an object`);
  return problems;
};
