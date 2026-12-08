import { CheckIn, CheckInStatus, CheckInTimes, SLOTS, Slot } from './models';
import { StudyProtocol, provisionalProtocol } from './protocol';

/**
 * Burst schedule: turns a start date and three local check-in times into real
 * moments in time, and works out each check-in's status at a given moment.
 *
 * Times follow the device's time zone (protocol.timeZone = 'device').
 * Building dates from local calendar parts lets JavaScript handle daylight
 * saving: on the spring change a time that does not exist (e.g. 02:30) moves
 * forward by an hour; on the autumn change a repeated time uses its first
 * occurrence.
 */
export interface BurstPlan {
  /** Day 1 of the burst as a local calendar date, YYYY-MM-DD. */
  startDate: string;
  totalDays: number;
  times: CheckInTimes;
  /**
   * Opening times that no longer follow `times`, keyed by check-in ID, as
   * ISO timestamps. Used for check-ins that were already open or completed
   * when the participant changed their times, so they keep their original
   * time (protocol.scheduleChangesApply = 'to-check-ins-not-yet-open').
   */
  fixed?: Record<string, string>;
}

export interface ScheduledCheckIn {
  id: string;
  day: number;
  slot: Slot;
  opensAt: Date;
  /** When the answer window closes; null when late answers are accepted. */
  closesAt: Date | null;
}

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

export function checkInId(day: number, slot: Slot): string {
  return `day${day}-slot${slot}`;
}

/** Local calendar date as YYYY-MM-DD. */
export function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** A local date a number of days after (or before) another one. */
export function addDays(date: string, days: number): string {
  const match = datePattern.exec(date);
  if (!match) throw new Error(`Invalid date: ${date}`);
  return localDate(
    new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days),
  );
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours! * 60 + minutes!;
}

/**
 * The check-ins of one study day. A day starts at its first check-in; later
 * check-ins whose clock time is earlier than the one before fall on the next
 * calendar date (an overnight schedule such as 22:00, 02:00, 08:00).
 */
export function scheduleDay(
  plan: BurstPlan,
  day: number,
  protocol: StudyProtocol = provisionalProtocol,
): ScheduledCheckIn[] {
  const match = datePattern.exec(plan.startDate);
  if (!match) throw new Error(`Invalid start date: ${plan.startDate}`);
  const [year, month, date] = [
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + day - 1,
  ];
  let offset = 0;
  let previous = -1;
  return SLOTS.map((slot) => {
    const minutes = minutesOf(plan.times[slot]);
    if (previous >= 0 && minutes <= previous) offset += 1;
    previous = minutes;
    const id = checkInId(day, slot);
    const fixed = plan.fixed?.[id];
    const opensAt = fixed
      ? new Date(fixed)
      : new Date(
          year,
          month,
          date + offset,
          Math.floor(minutes / 60),
          minutes % 60,
        );
    return {
      id,
      day,
      slot,
      opensAt,
      closesAt: protocol.lateAnswersAccepted
        ? null
        : new Date(opensAt.getTime() + protocol.windowMinutes * 60_000),
    };
  });
}

/** Every check-in in the burst, day by day. */
export function scheduleBurst(
  plan: BurstPlan,
  protocol: StudyProtocol = provisionalProtocol,
): ScheduledCheckIn[] {
  return Array.from({ length: plan.totalDays }, (_, i) =>
    scheduleDay(plan, i + 1, protocol),
  ).flat();
}

export function statusAt(
  checkIn: ScheduledCheckIn,
  now: Date,
  completed: ReadonlySet<string>,
): CheckInStatus {
  if (completed.has(checkIn.id)) return 'completed';
  if (now < checkIn.opensAt) return 'upcoming';
  if (!checkIn.closesAt || now < checkIn.closesAt) return 'available';
  return 'missed';
}

/**
 * The study day to show: the first day whose last check-in is still to come
 * or still open. Before the burst starts this is day 1; after it ends, the
 * last day. A day therefore stays on screen until its last window closes,
 * which also covers overnight schedules.
 */
export function currentDay(
  plan: BurstPlan,
  now: Date,
  protocol: StudyProtocol = provisionalProtocol,
): number {
  for (let day = 1; day <= plan.totalDays; day++) {
    const last = Math.max(
      ...scheduleDay(plan, day, protocol).map((c) =>
        (c.closesAt ?? c.opensAt).getTime(),
      ),
    );
    if (now.getTime() < last) return day;
  }
  return plan.totalDays;
}

export function toCheckIn(
  checkIn: ScheduledCheckIn,
  now: Date,
  completed: ReadonlySet<string>,
): CheckIn {
  return {
    id: checkIn.id,
    slot: checkIn.slot,
    scheduledAt: checkIn.opensAt.toISOString(),
    status: statusAt(checkIn, now, completed),
  };
}

/**
 * Before changing times: fix the opening time of every check-in that has
 * already opened or been completed, so the change only moves check-ins that
 * are not yet open.
 */
export function fixOpenedCheckIns(
  plan: BurstPlan,
  now: Date,
  completed: ReadonlySet<string>,
  protocol: StudyProtocol = provisionalProtocol,
): Record<string, string> {
  const fixed = { ...plan.fixed };
  for (const checkIn of scheduleBurst(plan, protocol))
    if (checkIn.opensAt <= now || completed.has(checkIn.id))
      fixed[checkIn.id] = checkIn.opensAt.toISOString();
  return fixed;
}
