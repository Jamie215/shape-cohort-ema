import {
  Participant,
  Study,
  Questionnaire,
  Submission,
  Receipt,
  CheckInTimes,
} from '../domain/models';

/**
 * The integration seam. Screens only ever talk to this interface, never to
 * `fetch`. EmPOWER's developer writes one object that implements it against
 * their own API, using their own sign-in session (cookies or tokens), and
 * passes it to `mountShapeEma`. See docs/INTEGRATION.md.
 *
 * Errors: throw `AppError` (from this package) with code
 * - 'auth' when the participant's session has ended (the app then calls the
 *   host's onSessionExpired),
 * - 'conflict' when the check-in is no longer open or was already answered,
 * - 'network' for anything temporary; the app offers "Try again".
 * Any other error shows a generic message.
 */
export interface EmaApi {
  /** The signed-in participant and their preferences. */
  getParticipant(): Promise<Participant>;
  /** The current burst: today's check-ins and progress. */
  getStudy(): Promise<Study>;
  /** Questions for one check-in. Reject with 'conflict' if it is not open. */
  getQuestionnaire(checkInId: string): Promise<Questionnaire>;
  /**
   * Save answers together with their study day, slot, scheduled time and time
   * zone, which the analysis needs. Reject with 'conflict' if those do not
   * match the check-in, or it is not open. Must be idempotent: the same idempotencyKey with the same
   * answers returns the original receipt, so a retry after a lost response
   * never creates a duplicate.
   */
  submit(submission: Submission): Promise<Receipt>;
  setReminders(enabled: boolean): Promise<Participant>;
  setCheckInTimes(times: CheckInTimes): Promise<Participant>;
}

/**
 * Reminder delivery seam (web push). Optional: without it, the Reminders
 * switch only saves the preference. `enable` must be called from a tap, as
 * browsers only show the permission prompt in response to one.
 */
export interface ReminderChannel {
  /** Whether this browser can receive reminders at all. */
  supported(): boolean;
  /** Ask permission and register this device. Reject with AppError. */
  enable(): Promise<void>;
  /** Stop reminders on this device. */
  disable(): Promise<void>;
}
