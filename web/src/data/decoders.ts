import { orderedCheckInTimes } from '../domain/checkInTimes';
import {
  CHECK_IN_STATUSES,
  SLOTS,
  AppError,
  Participant,
  Study,
  Questionnaire,
  Receipt,
} from '../domain/models';

/**
 * Checks data from the host's API before any screen uses it. Each checker
 * returns a list of problems in plain words, with the field path, so a
 * mismatch between EmPOWER's data and this app's schema is easy to find.
 * An empty list means the value is valid.
 */
export type Checker = (value: unknown, path?: string) => string[];
type Guard<T> = (value: unknown) => value is T;

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}
function isTimestamp(value: unknown): value is string {
  return isText(value) && Number.isFinite(Date.parse(value));
}
function guard<T>(check: Checker): Guard<T> {
  return (value): value is T => check(value).length === 0;
}

export const checkParticipant: Checker = (v, path = 'participant') => {
  if (!isObject(v)) return [`${path} must be an object`];
  const problems: string[] = [];
  for (const key of ['id', 'firstName', 'email'])
    if (!isText(v[key])) problems.push(`${path}.${key} must be non-empty text`);
  if (typeof v.reminders !== 'boolean')
    problems.push(`${path}.reminders must be true or false`);
  if (v.checkInTimes !== undefined && !orderedCheckInTimes(v.checkInTimes))
    problems.push(
      `${path}.checkInTimes must map 1, 2 and 3 to three different HH:MM times, in order (they may cross midnight)`,
    );
  return problems;
};

export const checkStudy: Checker = (v, path = 'study') => {
  if (!isObject(v)) return [`${path} must be an object`];
  const problems: string[] = [];
  if (!isText(v.id)) problems.push(`${path}.id must be non-empty text`);
  const totalDays = Number.isInteger(v.totalDays) ? Number(v.totalDays) : NaN;
  if (!(totalDays >= 1))
    problems.push(`${path}.totalDays must be a whole number of at least 1`);
  if (
    !Number.isInteger(v.day) ||
    Number(v.day) < 1 ||
    Number(v.day) > totalDays
  )
    problems.push(`${path}.day must be a whole number from 1 to totalDays`);
  if (
    !Number.isInteger(v.completedInBurst) ||
    Number(v.completedInBurst) < 0 ||
    Number(v.completedInBurst) > totalDays * SLOTS.length
  )
    problems.push(
      `${path}.completedInBurst must be a whole number from 0 to totalDays × ${SLOTS.length}`,
    );
  if (!Array.isArray(v.checkIns)) {
    problems.push(`${path}.checkIns must be a list (it may be empty)`);
    return problems;
  }
  v.checkIns.forEach((c, i) => {
    const at = `${path}.checkIns[${i}]`;
    if (!isObject(c)) {
      problems.push(`${at} must be an object`);
      return;
    }
    if (!isText(c.id)) problems.push(`${at}.id must be non-empty text`);
    if (!(SLOTS as readonly unknown[]).includes(c.slot))
      problems.push(`${at}.slot must be 1, 2 or 3`);
    if (!isTimestamp(c.scheduledAt))
      problems.push(
        `${at}.scheduledAt must be an ISO 8601 timestamp, e.g. 2026-10-06T13:00:00-04:00`,
      );
    if (c.closesAt !== null && !isTimestamp(c.closesAt))
      problems.push(
        `${at}.closesAt must be an ISO 8601 timestamp or null, e.g. 2026-10-06T19:55:00-04:00`,
      );
    else if (
      isTimestamp(c.closesAt) &&
      isTimestamp(c.scheduledAt) &&
      Date.parse(c.closesAt) <= Date.parse(c.scheduledAt)
    )
      problems.push(`${at}.closesAt must be after scheduledAt`);
    if (!(CHECK_IN_STATUSES as readonly unknown[]).includes(c.status))
      problems.push(
        `${at}.status must be one of ${CHECK_IN_STATUSES.join(', ')}`,
      );
  });
  const ids = v.checkIns.map((c) => (isObject(c) ? c.id : undefined));
  if (new Set(ids).size !== ids.length)
    problems.push(`${path}.checkIns must not repeat an id`);
  return problems;
};

export const checkQuestionnaire: Checker = (v, path = 'questionnaire') => {
  if (!isObject(v)) return [`${path} must be an object`];
  const problems: string[] = [];
  if (!isText(v.version))
    problems.push(`${path}.version must be non-empty text`);
  if (typeof v.demo !== 'boolean')
    problems.push(`${path}.demo must be true or false`);
  if (!Array.isArray(v.steps) || !v.steps.length) {
    problems.push(`${path}.steps must be a non-empty list of steps`);
    return problems;
  }
  const ids: unknown[] = [];
  v.steps.forEach((step, s) => {
    const at = `${path}.steps[${s}]`;
    if (!Array.isArray(step) || !step.length) {
      problems.push(`${at} must be a non-empty list of questions`);
      return;
    }
    step.forEach((q, i) => {
      const qat = `${at}[${i}]`;
      if (!isObject(q)) {
        problems.push(`${qat} must be an object`);
        return;
      }
      ids.push(q.id);
      if (!isText(q.id)) problems.push(`${qat}.id must be non-empty text`);
      if (!isText(q.label))
        problems.push(`${qat}.label must be non-empty text`);
      if (!['radio', 'grid'].includes(String(q.layout)))
        problems.push(`${qat}.layout must be "radio" or "grid"`);
      if (
        !Array.isArray(q.options) ||
        q.options.length < 2 ||
        !q.options.every(isText) ||
        new Set(q.options).size !== q.options.length
      )
        problems.push(
          `${qat}.options must be at least two different non-empty texts`,
        );
    });
  });
  if (new Set(ids).size !== ids.length)
    problems.push(`${path} must not repeat a question id`);
  return problems;
};

export const checkReceipt: Checker = (v, path = 'receipt') => {
  if (!isObject(v)) return [`${path} must be an object`];
  const problems: string[] = [];
  if (!isText(v.id)) problems.push(`${path}.id must be non-empty text`);
  if (!isTimestamp(v.completedAt))
    problems.push(`${path}.completedAt must be an ISO 8601 timestamp`);
  return problems;
};

export const isParticipant = guard<Participant>(checkParticipant);
export const isStudy = guard<Study>(checkStudy);
export const isQuestionnaire = guard<Questionnaire>(checkQuestionnaire);
export const isReceipt = guard<Receipt>(checkReceipt);

/**
 * Returns the value if it passes the check; otherwise throws a safe message
 * for participants. The detailed problems go to the browser console for the
 * developer. They name fields only, never participant answers or values.
 */
export function decode<T>(value: unknown, check: Checker): T {
  const problems = check(value);
  if (problems.length) {
    console.warn(
      `[shape-ema] Data does not match the schema:\n- ${problems.join('\n- ')}`,
    );
    throw new AppError(
      'configuration',
      'The server returned data the app cannot display. Please contact the study team.',
    );
  }
  return value as T;
}
