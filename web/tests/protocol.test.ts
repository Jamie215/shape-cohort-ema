import { expect, test } from 'vitest';
import {
  checkInTimesRule,
  validCheckInTimes,
} from '../src/domain/checkInTimes';
import { checkInsPerBurst, provisionalProtocol } from '../src/domain/protocol';

test('a 7-day burst with three check-ins a day has 21 check-ins', () => {
  expect(checkInsPerBurst(provisionalProtocol)).toBe(21);
});

test('enforces the minimum gap between neighbouring check-ins', () => {
  // Exactly 2 hours apart is allowed.
  expect(validCheckInTimes({ 1: '08:00', 2: '10:00', 3: '12:00' })).toBe(true);
  // First and second only 1 hour apart.
  expect(validCheckInTimes({ 1: '08:00', 2: '09:00', 3: '20:00' })).toBe(false);
  // Third (07:00) is only 1 hour before the next day's first (08:00).
  expect(validCheckInTimes({ 1: '08:00', 2: '14:00', 3: '07:00' })).toBe(false);
  // Overnight schedule with wide gaps is still allowed.
  expect(validCheckInTimes({ 1: '22:00', 2: '02:00', 3: '08:00' })).toBe(true);
});

test('gap and wording follow the protocol settings', () => {
  const strict = { ...provisionalProtocol, minGapMinutes: 240 };
  const times = { 1: '08:00', 2: '11:00', 3: '20:00' };
  expect(validCheckInTimes(times)).toBe(true);
  expect(validCheckInTimes(times, strict)).toBe(false);
  expect(checkInTimesRule(strict)).toContain('at least 4 hours apart');
  expect(
    checkInTimesRule({ ...provisionalProtocol, minGapMinutes: 90 }),
  ).toContain('at least 90 minutes apart');
});

test('rejects malformed, unordered, duplicate and multi-day times', () => {
  expect(validCheckInTimes({ 1: '24:00', 2: '13:00', 3: '20:00' })).toBe(false);
  expect(validCheckInTimes({ 1: '14:00', 2: '13:00', 3: '20:00' })).toBe(false);
  const night = { 1: '22:00', 2: '02:00', 3: '08:00' };
  expect(validCheckInTimes({ ...night, 2: '22:00' })).toBe(false);
  expect(validCheckInTimes({ 1: '22:00', 2: '08:00', 3: '02:00' })).toBe(false);
});
