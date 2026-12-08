import { displayCheckInTime, localClockTime } from '../domain/checkInTimes';
import { Slot } from '../domain/models';
import { localDate } from '../domain/schedule';

export const slotLabel: Record<Slot, string> = {
  1: 'First',
  2: 'Second',
  3: 'Third',
};

/**
 * A check-in's time for display, e.g. "1:00 PM". When it falls on a later
 * calendar date than the study day's first check-in (an overnight
 * schedule), the weekday is added: "2:00 AM, Wed".
 */
export function checkInTimeLabel(scheduledAt: string, dayStart?: string) {
  const time = displayCheckInTime(localClockTime(scheduledAt));
  const date = new Date(scheduledAt);
  if (!dayStart || localDate(date) === localDate(new Date(dayStart)))
    return time;
  const weekday = date.toLocaleDateString('en-CA', { weekday: 'short' });
  return `${time}, ${weekday}`;
}

/** Random ID, also in non-HTTPS development pages where randomUUID is missing. */
export function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
