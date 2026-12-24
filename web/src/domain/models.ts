/** Check-ins are numbered 1 to 3 within a study day, never named by time of day. */
export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];
/** Local times as HH:MM (24-hour), keyed by slot. */
export type CheckInTimes = Record<Slot, string>;
/**
 * completed: answered. available: open now. upcoming: not open yet.
 * missed: its window closed without an answer.
 */
export const CHECK_IN_STATUSES = [
  'completed',
  'available',
  'upcoming',
  'missed',
] as const;
export type CheckInStatus = (typeof CHECK_IN_STATUSES)[number];
export interface Participant {
  id: string;
  firstName: string;
  email: string;
  reminders: boolean;
  checkInTimes?: CheckInTimes;
}
export interface CheckIn {
  id: string;
  slot: Slot;
  /** When the check-in opens, as an ISO 8601 timestamp with time zone. */
  scheduledAt: string;
  /**
   * When the answer window closes, as an ISO 8601 timestamp with time zone;
   * null when the check-in does not close.
   */
  closesAt: string | null;
  status: CheckInStatus;
}
export interface Study {
  id: string;
  /** The current study day, 1 to totalDays. */
  day: number;
  totalDays: number;
  /** Check-ins completed so far in this burst, across all days. */
  completedInBurst: number;
  /** The current study day's check-ins, in slot order. */
  checkIns: CheckIn[];
}
/** All check-ins in the burst: days × check-ins per day. */
export function checkInsInBurst(study: Pick<Study, 'totalDays'>): number {
  return study.totalDays * SLOTS.length;
}
export interface Question {
  id: string;
  label: string;
  options: string[];
  layout: 'radio' | 'grid';
}
export interface Questionnaire {
  version: string;
  demo: boolean;
  steps: Question[][];
}
export type Answers = Record<string, string>;
export interface Submission {
  checkInId: string;
  /** The study day the check-in belongs to, 1 to totalDays. */
  studyDay: number;
  slot: Slot;
  /** When the check-in was scheduled to open, as the server sent it. */
  scheduledAt: string;
  /**
   * The device's time zone, e.g. "America/Toronto", so analysis can work out
   * local time. When it was completed is the server's to record (Receipt).
   */
  timeZone: string;
  questionnaireVersion: string;
  answers: Answers;
  idempotencyKey: string;
}
export interface Receipt {
  id: string;
  completedAt: string;
}
export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string; code?: AppErrorCode }
  | { status: 'ready'; data: T };
export type AppErrorCode =
  | 'auth'
  | 'network'
  | 'validation'
  | 'conflict'
  | 'configuration'
  | 'permission';
export class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
export function errorMessage(error: unknown): string {
  return error instanceof AppError
    ? error.message
    : 'Something went wrong. Please try again.';
}
