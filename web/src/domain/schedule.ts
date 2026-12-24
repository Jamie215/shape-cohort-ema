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
  /**
   * Day 1 of the burst as a local calendar date, YYYY-MM-DD. Until the first
   * check-in is completed this is only the earliest day 1 can be; see
   * startWhenAnswered.
   */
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
  /**
   * Closing times that no longer follow the rule, keyed by check-in ID, as
   * ISO timestamps. A check-in that has opened keeps its closing time even
   * if the next check-in's time changes.
   */
  fixedCloses?: Record<string, string>;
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
  const opening = SLOTS.map((slot) => {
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
    return { id, day, slot, opensAt };
  });
  // A check-in closes shortly before the next one opens; the last one of the
  // day stays open for a fixed time. Worked out in real milliseconds, so it
  // holds across midnight and daylight-saving changes.
  return opening.map((c, i) => {
    const fixedClose = plan.fixedCloses?.[c.id];
    const next = opening[i + 1];
    const closesAt = protocol.lateAnswersAccepted
      ? null
      : fixedClose
        ? new Date(fixedClose)
        : next
          ? new Date(
              next.opensAt.getTime() - protocol.closeBeforeNextMinutes * 60_000,
            )
          : new Date(c.opensAt.getTime() + protocol.lastWindowMinutes * 60_000);
    return { ...c, closesAt };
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

/** When a study day ends: its last check-in closes (or opens, if none close). */
function dayEnd(plan: BurstPlan, day: number, protocol: StudyProtocol): number {
  return Math.max(
    ...scheduleDay(plan, day, protocol).map((c) =>
      (c.closesAt ?? c.opensAt).getTime(),
    ),
  );
}

/**
 * The plan with day 1 on the right date. A burst starts at the first
 * completed check-in (protocol.burstStart): while nothing is completed, a
 * day that ends without an answer does not count, and day 1 moves to the
 * next date. The first completed check-in locks day 1 to its study day, and
 * check-ins skipped earlier that day are missed.
 */
export function startWhenAnswered(
  plan: BurstPlan,
  now: Date,
  completed: ReadonlySet<string>,
  protocol: StudyProtocol = provisionalProtocol,
): BurstPlan {
  let current = plan;
  while (completed.size === 0 && now.getTime() >= dayEnd(current, 1, protocol))
    // Fixed times belong to the day that just ended, so they are dropped.
    current = {
      startDate: addDays(current.startDate, 1),
      totalDays: current.totalDays,
      times: current.times,
    };
  return current;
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
  for (let day = 1; day <= plan.totalDays; day++)
    if (now.getTime() < dayEnd(plan, day, protocol)) return day;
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
    closesAt: checkIn.closesAt?.toISOString() ?? null,
    status: statusAt(checkIn, now, completed),
  };
}

/**
 * Before changing times: fix the opening and closing time of every check-in
 * that has already opened or been completed, so the change only moves
 * check-ins that are not yet open, and an open one does not close early.
 */
export function fixOpenedCheckIns(
  plan: BurstPlan,
  now: Date,
  completed: ReadonlySet<string>,
  protocol: StudyProtocol = provisionalProtocol,
): Pick<BurstPlan, 'fixed' | 'fixedCloses'> {
  const fixed = { ...plan.fixed };
  const fixedCloses = { ...plan.fixedCloses };
  for (const checkIn of scheduleBurst(plan, protocol))
    if (checkIn.opensAt <= now || completed.has(checkIn.id)) {
      fixed[checkIn.id] = checkIn.opensAt.toISOString();
      if (checkIn.closesAt)
        fixedCloses[checkIn.id] = checkIn.closesAt.toISOString();
    }
  return { fixed, fixedCloses };
}
