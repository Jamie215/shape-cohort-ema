import { CheckInTimes, SLOTS } from './models';
import { StudyProtocol, provisionalProtocol } from './protocol';
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutes after midnight for an HH:MM time, or NaN when it is not HH:MM. */
export function toMinutes(time: string): number {
  if (!timePattern.test(time)) return NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours! * 60 + minutes!;
}

/** The local time of day of a Date, as HH:MM (24-hour). */
export function fromDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const defaultCheckInTimes: CheckInTimes = {
  1: '08:00',
  2: '13:00',
  3: '20:00',
};
/**
 * True when the three times are valid HH:MM values in slot order within one
 * 24-hour cycle (they may cross midnight), and every neighbouring pair,
 * including third to the next day's first, is at least the protocol's
 * minimum gap apart.
 */
export function validCheckInTimes(
  value: unknown,
  protocol: StudyProtocol = provisionalProtocol,
): value is CheckInTimes {
  if (!value || typeof value !== 'object') return false;
  const times = value as CheckInTimes;
  const minutes = SLOTS.map((slot) =>
    typeof times[slot] === 'string' ? toMinutes(times[slot]) : NaN,
  );
  if (!minutes.every(Number.isFinite)) return false;
  const firstGap = (minutes[1]! - minutes[0]! + 1440) % 1440;
  const secondGap = (minutes[2]! - minutes[1]! + 1440) % 1440;
  const wrapGap = 1440 - firstGap - secondGap;
  const minGap = Math.max(1, protocol.minGapMinutes);
  return firstGap >= minGap && secondGap >= minGap && wrapGap >= minGap;
}
/** Plain-language rule shown when times are not valid. */
export function checkInTimesRule(
  protocol: StudyProtocol = provisionalProtocol,
): string {
  const gap = protocol.minGapMinutes;
  const amount =
    gap % 60 === 0
      ? `${gap / 60} ${gap === 60 ? 'hour' : 'hours'}`
      : `${gap} minutes`;
  return `Choose three times in first, second, third order, at least ${amount} apart. Times may cross midnight.`;
}
/** An HH:MM time as participants read it, e.g. "1:05 PM". */
export function displayCheckInTime(time: string): string {
  const [hours, minutes] = time.split(':');
  const hour = Number(hours);
  return `${hour % 12 || 12}:${minutes} ${hour < 12 ? 'AM' : 'PM'}`;
}
