import { describe, expect, test, vi } from 'vitest';
import { stepComplete, validateSubmission } from '../src/domain/validation';
import { demoQuestionnaire } from '../src/data/configApi';
import {
  checkStudy,
  decode,
  isParticipant,
  isQuestionnaire,
  isStudy,
} from '../src/data/decoders';

const study = {
  id: 's',
  day: 1,
  totalDays: 7,
  completedInBurst: 0,
  checkIns: [
    {
      id: 'day1-slot1',
      slot: 1,
      scheduledAt: '2026-10-06T08:00:00-04:00',
      closesAt: '2026-10-06T12:55:00-04:00',
      status: 'missed',
    },
  ],
};

describe('validation boundaries', () => {
  test('requires a valid choice for every question', () => {
    expect(
      stepComplete(demoQuestionnaire.steps[0]!, { pain: 'Mild pain' }),
    ).toBe(false);
    expect(
      stepComplete(demoQuestionnaire.steps[0]!, {
        pain: 'Mild pain',
        location: 'Hands',
      }),
    ).toBe(true);
    expect(() =>
      validateSubmission(demoQuestionnaire, { pain: 'invented answer' }),
    ).toThrow();
  });

  test('rejects empty, malformed and duplicated questionnaires', () => {
    expect(isQuestionnaire(demoQuestionnaire)).toBe(true);
    expect(isQuestionnaire({ ...demoQuestionnaire, steps: [] })).toBe(false);
    expect(
      isQuestionnaire({
        ...demoQuestionnaire,
        steps: [demoQuestionnaire.steps[0], demoQuestionnaire.steps[0]],
      }),
    ).toBe(false);
  });

  test('checks study bounds, statuses and timestamps', () => {
    expect(isStudy(study)).toBe(true);
    expect(isStudy({ ...study, completedInBurst: 21 })).toBe(true);
    expect(isStudy({ ...study, completedInBurst: 22 })).toBe(false);
    expect(isStudy({ ...study, completedInBurst: -1 })).toBe(false);
    expect(isStudy({ ...study, completedInBurst: undefined })).toBe(false);
    expect(
      isStudy({
        ...study,
        checkIns: [{ ...study.checkIns[0], scheduledAt: '8:00 AM' }],
      }),
    ).toBe(false);
    expect(
      isStudy({
        ...study,
        checkIns: [{ ...study.checkIns[0], status: 'skipped' }],
      }),
    ).toBe(false);
  });

  test('explains each problem with its field path', () => {
    expect(checkStudy({ ...study, day: 9 })).toEqual([
      'study.day must be a whole number from 1 to totalDays',
    ]);
    expect(
      isParticipant({
        id: '1',
        firstName: 'Alex',
        email: 'a@example.com',
        reminders: true,
        checkInTimes: { 1: '08:00', 2: '13:00', 3: 'oops' },
      }),
    ).toBe(false);
  });

  test('saved times closer than the minimum gap still load', () => {
    // The gap is checked when times are saved. Checking it again on load
    // would lock people out if the study later raises the minimum.
    const person = {
      id: '1',
      firstName: 'Alex',
      email: 'a@example.com',
      reminders: true,
    };
    const load = (checkInTimes: object) =>
      isParticipant({ ...person, checkInTimes });
    expect(load({ 1: '08:00', 2: '09:00', 3: '20:00' })).toBe(true);
    expect(load({ 1: '22:00', 2: '22:30', 3: '08:00' })).toBe(true);
    // Still refused: out of order, repeated or malformed times.
    expect(load({ 1: '14:00', 2: '13:00', 3: '20:00' })).toBe(false);
    expect(load({ 1: '08:00', 2: '08:00', 3: '20:00' })).toBe(false);
    expect(load({ 1: '24:00', 2: '13:00', 3: '20:00' })).toBe(false);
    expect(load({ 1: '08:00', 2: '13:00' })).toBe(false);
  });

  test('decode shows a safe message and logs field names only', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => decode({ day: -1, secret: 'x' }, checkStudy)).toThrow(
      'server returned data',
    );
    expect(warn.mock.calls[0]?.[0]).toContain('study.day');
    expect(warn.mock.calls[0]?.[0]).not.toContain('secret');
  });
});
