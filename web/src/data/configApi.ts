import {
  checkInTimesRule,
  defaultCheckInTimes,
  localClockTime,
  validCheckInTimes,
} from '../domain/checkInTimes';
import {
  AppError,
  CheckInTimes,
  Participant,
  Questionnaire,
  Receipt,
} from '../domain/models';
import { StudyProtocol, provisionalProtocol } from '../domain/protocol';
import {
  BurstPlan,
  addDays,
  currentDay,
  fixOpenedCheckIns,
  localDate,
  scheduleBurst,
  scheduleDay,
  startWhenAnswered,
  statusAt,
  toCheckIn,
} from '../domain/schedule';
import { validateSubmission } from '../domain/validation';
import { EmaApi } from './contracts';
import { checkTestConfig, TestConfig } from './testConfig';
import demoQuestionnaireJson from '../../dev-config/demo-questionnaire.json';

export const demoQuestionnaire = demoQuestionnaireJson as Questionnaire;

/** Where the adapter keeps its state between page loads, if anywhere. */
export type StateStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface ConfigApiOptions {
  /** The clock. Tests pass a fixed time; the demo uses the real one. */
  now?: () => Date;
  /**
   * Keeps answers and preference changes across reloads. The demo passes
   * sessionStorage (cleared when the tab closes; fictional data only).
   */
  storage?: StateStorage;
  /** Storage key; one per configuration so they do not mix. */
  storageKey?: string;
  protocol?: StudyProtocol;
}

interface State {
  participant: Participant;
  plan: BurstPlan;
  /** Check-in ID → when it was completed. */
  completed: Record<string, string>;
  /** Idempotency key → the submission it was used for and its receipt. */
  receipts: Record<string, { fingerprint: string; receipt: Receipt }>;
}

/** Check-in times starting at a moment, then 5 and 10 hours later. */
function timesFrom(first: Date): CheckInTimes {
  const later = (hours: number) =>
    localClockTime(new Date(first.getTime() + hours * 3_600_000));
  return { 1: localClockTime(first), 2: later(5), 3: later(10) };
}

export type ConfigApi = EmaApi & {
  /** Forget saved changes and start again from the configuration file. */
  reset(): void;
};

/**
 * An EmaApi served from a test configuration (see testConfig.ts). It reads
 * and writes like the real backend will: answers mark check-ins completed,
 * changed times move check-ins that are not yet open, and statuses follow
 * the clock. It stands in for EmPOWER during development and tests only.
 */
export function createConfigApi(
  config: TestConfig,
  options: ConfigApiOptions = {},
): ConfigApi {
  const problems = checkTestConfig(config);
  if (problems.length)
    throw new Error(`Invalid test configuration:\n- ${problems.join('\n- ')}`);
  const now = options.now ?? (() => new Date());
  const protocol = options.protocol ?? provisionalProtocol;
  const storage = options.storage;
  const key = options.storageKey ?? `shape-ema.test.${config.burst.id}`;
  const questionnaire = config.questionnaire ?? demoQuestionnaire;
  const latency = config.simulate?.latencyMs ?? 300;

  function initial(): State {
    // With opensNow, today's first check-in opened 10 minutes ago, so the
    // calendar date of that opening (not of now) is the current study day.
    const opened = new Date(now().getTime() - 10 * 60_000);
    const times = config.burst.opensNow
      ? timesFrom(opened)
      : (config.participant.checkInTimes ?? defaultCheckInTimes);
    const today = localDate(config.burst.opensNow ? opened : now());
    const startDate =
      config.burst.startDate ??
      addDays(today, -(config.burst.startDaysAgo ?? 0));
    const plan: BurstPlan = {
      startDate,
      totalDays: config.burst.totalDays,
      times: { ...times },
    };
    // Completed check-ins keep the time they were scheduled for.
    const fixed: Record<string, string> = {};
    const completed: Record<string, string> = {};
    for (const c of scheduleBurst(plan, protocol))
      if (config.completed.includes(c.id)) {
        fixed[c.id] = c.opensAt.toISOString();
        completed[c.id] = c.opensAt.toISOString();
      }
    return {
      participant: { ...config.participant, checkInTimes: { ...times } },
      plan: { ...plan, fixed },
      completed,
      receipts: {},
    };
  }

  function load(): State {
    try {
      const saved = storage?.getItem(key);
      if (saved) return JSON.parse(saved) as State;
    } catch {
      /* Unreadable saved state: start again from the file. */
    }
    return initial();
  }
  let state = load();
  function save() {
    try {
      storage?.setItem(key, JSON.stringify(state));
    } catch {
      /* Storage full or blocked: keep working in memory. */
    }
  }

  const wait = () =>
    new Promise<void>((resolve) => setTimeout(resolve, latency));
  const completedSet = () => new Set(Object.keys(state.completed));
  const participant = () => structuredClone(state.participant);
  /** The plan as of a moment: day 1 waits for the first completed check-in. */
  const planAt = (at: Date) =>
    startWhenAnswered(state.plan, at, completedSet(), protocol);
  function findCheckIn(id: string, at: Date) {
    return scheduleBurst(planAt(at), protocol).find((c) => c.id === id);
  }

  return {
    reset() {
      storage?.removeItem(key);
      state = initial();
    },
    async getParticipant() {
      await wait();
      return participant();
    },
    async getStudy() {
      await wait();
      if (config.simulate?.loadError)
        throw new AppError(
          'network',
          'Study data could not be loaded. Please try again.',
        );
      const at = now();
      const plan = planAt(at);
      const day = currentDay(plan, at, protocol);
      const done = completedSet();
      return {
        id: config.burst.id,
        day,
        totalDays: plan.totalDays,
        completedInBurst: done.size,
        checkIns: scheduleDay(plan, day, protocol).map((c) =>
          toCheckIn(c, at, done),
        ),
      };
    },
    async getQuestionnaire(checkInId) {
      await wait();
      const at = now();
      const checkIn = findCheckIn(checkInId, at);
      if (!checkIn || statusAt(checkIn, at, completedSet()) !== 'available')
        throw new AppError('conflict', 'This check-in is not available.');
      return structuredClone(questionnaire);
    },
    async submit(submission) {
      await wait();
      validateSubmission(questionnaire, submission.answers);
      if (submission.questionnaireVersion !== questionnaire.version)
        throw new AppError(
          'conflict',
          'The questionnaire changed. Please start again.',
        );
      const fingerprint = JSON.stringify(submission);
      const existing = state.receipts[submission.idempotencyKey];
      if (existing) {
        if (existing.fingerprint !== fingerprint)
          throw new AppError(
            'conflict',
            'This submission key has already been used.',
          );
        return { ...existing.receipt };
      }
      const at = now();
      const checkIn = findCheckIn(submission.checkInId, at);
      if (
        !checkIn ||
        statusAt(checkIn, at, completedSet()) !== 'available' ||
        // The same ID can mean a later date while day 1 is still waiting for
        // a first answer, so the study day and time must match as well.
        submission.studyDay !== checkIn.day ||
        submission.slot !== checkIn.slot ||
        Date.parse(submission.scheduledAt) !== checkIn.opensAt.getTime()
      )
        throw new AppError('conflict', 'This check-in is no longer available.');
      if (config.simulate?.submitError)
        throw new AppError(
          'network',
          'Your check-in could not be saved. Your answers are still here. Please try again.',
        );
      const receipt: Receipt = {
        id: `receipt-${submission.idempotencyKey}`,
        completedAt: at.toISOString(),
      };
      const plan = planAt(at);
      state = {
        ...state,
        // Saving this plan locks day 1 once the first check-in is completed.
        plan: {
          ...plan,
          fixed: {
            ...plan.fixed,
            [checkIn.id]: checkIn.opensAt.toISOString(),
          },
        },
        completed: { ...state.completed, [checkIn.id]: receipt.completedAt },
        receipts: {
          ...state.receipts,
          [submission.idempotencyKey]: { fingerprint, receipt },
        },
      };
      save();
      return { ...receipt };
    },
    async setCheckInTimes(times) {
      await wait();
      if (!validCheckInTimes(times, protocol))
        throw new AppError('validation', checkInTimesRule(protocol));
      const at = now();
      const plan = planAt(at);
      state = {
        ...state,
        plan: {
          ...plan,
          times: { ...times },
          ...fixOpenedCheckIns(plan, at, completedSet(), protocol),
        },
        participant: { ...state.participant, checkInTimes: { ...times } },
      };
      save();
      return participant();
    },
    async setReminders(enabled) {
      await wait();
      state = {
        ...state,
        participant: { ...state.participant, reminders: enabled },
      };
      save();
      return participant();
    },
  };
}
