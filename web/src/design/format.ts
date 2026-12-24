import { displayCheckInTime, localClockTime } from '../domain/checkInTimes';
import { Slot, Study } from '../domain/models';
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

/**
 * True before the burst's first check-in: day 1, nothing answered and
 * nothing open yet. The server sends day 1 until then.
 */
export function burstNotStarted(study: Study): boolean {
  return (
    study.day === 1 &&
    study.completedInBurst === 0 &&
    study.checkIns.length > 0 &&
    study.checkIns.every((c) => c.status === 'upcoming')
  );
}

/** The date the burst starts, e.g. "Sunday, October 4". */
export function burstStartLabel(study: Study): string | undefined {
  const first = study.checkIns[0];
  if (!first) return undefined;
  return new Date(first.scheduledAt).toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * What the participant can do next, in one short sentence, worked out from
 * the check-ins' statuses and times (the app keeps no clock of its own).
 * Undefined when there is nothing to add: no check-ins today, or the burst
 * is over (Home shows its own message then).
 */
export function nextStep(study: Study): string | undefined {
  const text = nextStepText(study);
  // Keep "7:55 PM" together when the line wraps on a narrow phone.
  return text?.replace(/ (AM|PM)\b/g, '\u00a0$1');
}

function nextStepText(study: Study): string | undefined {
  const { checkIns, day, totalDays } = study;
  const dayStart = checkIns[0]?.scheduledAt;
  if (!dayStart) return undefined;
  if (burstNotStarted(study))
    return `First check-in at ${checkInTimeLabel(dayStart)}`;
  const open = checkIns.find((c) => c.status === 'available');
  if (open)
    return open.closesAt
      ? `${slotLabel[open.slot]} check-in is open until ${checkInTimeLabel(open.closesAt, dayStart)}`
      : `${slotLabel[open.slot]} check-in is open now`;
  const next = checkIns.find((c) => c.status === 'upcoming');
  if (next)
    return `Next: ${slotLabel[next.slot].toLowerCase()} check-in at ${checkInTimeLabel(next.scheduledAt, dayStart)}`;
  return day < totalDays ? 'No more check-ins today' : undefined;
}

/** The device's time zone name, e.g. "America/Toronto". */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Random ID, also in non-HTTPS development pages where randomUUID is missing. */
export function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
