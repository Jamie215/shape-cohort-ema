import { CheckInTimes, SLOTS } from './models';
import { StudyProtocol, provisionalProtocol } from './protocol';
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
  const ordered = SLOTS.map((slot) => times[slot]);
  if (
    !ordered.every(
      (time) =>
        typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
    )
  )
    return false;
  const minutes = ordered.map((time) => {
    const [hours, minute] = time.split(':').map(Number);
    return hours! * 60 + minute!;
  });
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
export function displayCheckInTime(time: string): string {
  const [hours, minutes] = time.split(':');
  const hour = Number(hours);
  return `${hour % 12 || 12}:${minutes} ${hour < 12 ? 'AM' : 'PM'}`;
}
/** The local clock time of a timestamp as HH:MM (24-hour). */
export function localClockTime(timestamp: string | Date): string {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
