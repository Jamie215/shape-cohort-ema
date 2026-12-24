import { SLOTS } from './models';

/**
 * Study protocol: the rules for when check-ins happen.
 *
 * PROVISIONAL. Every value below is a placeholder agreed for development.
 * The research team has not decided these rules yet (see the open questions
 * in the development plan). Change them here; nothing else should hard-code
 * them. Later, Empower may supply these values instead.
 */
export interface StudyProtocol {
  /** Length of one burst, in days. */
  burstLengthDays: number;
  /**
   * When day 1 of a burst begins: the study day of the first completed
   * check-in. Days before it without an answer do not count; check-ins
   * skipped earlier on day 1 are missed.
   */
  burstStart: 'first-completed-check-in';
  /**
   * A check-in closes this many minutes before the next one in the same
   * study day opens.
   */
  closeBeforeNextMinutes: number;
  /** How long the last check-in of a study day stays open, in minutes. */
  lastWindowMinutes: number;
  /** Whether a check-in can still be answered after its window closes. */
  lateAnswersAccepted: boolean;
  /** Smallest allowed gap between neighbouring check-ins, in minutes. */
  minGapMinutes: number;
  /** Reminder times, in minutes after a check-in opens. */
  reminderDelaysMinutes: readonly number[];
  /** Which time zone the schedule follows. */
  timeZone: 'device';
  /** Which check-ins a change of times affects. */
  scheduleChangesApply: 'to-check-ins-not-yet-open';
}

export const provisionalProtocol: StudyProtocol = {
  burstLengthDays: 7,
  burstStart: 'first-completed-check-in',
  closeBeforeNextMinutes: 5,
  lastWindowMinutes: 120,
  lateAnswersAccepted: false,
  minGapMinutes: 120,
  reminderDelaysMinutes: [30],
  timeZone: 'device',
  scheduleChangesApply: 'to-check-ins-not-yet-open',
};

/** Total check-ins in one burst (days × check-ins per day). */
export function checkInsPerBurst(protocol: StudyProtocol): number {
  return protocol.burstLengthDays * SLOTS.length;
}
