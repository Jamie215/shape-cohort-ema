import {
  checkInTimesRule,
  defaultCheckInTimes,
  validCheckInTimes,
  displayCheckInTime,
} from '../domain/checkInTimes';
import { provisionalProtocol } from '../domain/protocol';
import { EmaApi } from './contracts';
import {
  AppError,
  Participant,
  Questionnaire,
  Study,
  Receipt,
} from '../domain/models';
import { validateLogin, validateSubmission } from '../domain/validation';
export const DEMO_SCENARIOS = [
  'normal',
  'empty',
  'load-error',
  'submit-error',
] as const;
export type DemoScenario = (typeof DEMO_SCENARIOS)[number];
export const demoQuestionnaire: Questionnaire = {
  version: 'demo-v1',
  demo: true,
  steps: [
    [
      {
        id: 'pain',
        label: 'How is your pain right now?',
        options: ['No pain', 'Mild pain', 'Moderate pain', 'Severe pain'],
        layout: 'radio',
      },
      {
        id: 'location',
        label: 'Where do you feel it most?',
        options: ['Hands', 'Wrists', 'Knees', 'Hips', 'Other', 'No pain'],
        layout: 'grid',
      },
    ],
    [
      {
        id: 'energy',
        label: 'How is your energy right now?',
        options: ['Very low', 'Low', 'Good', 'Very good'],
        layout: 'radio',
      },
      {
        id: 'activity',
        label: 'What have you been doing?',
        options: [
          'Resting',
          'Working',
          'Walking',
          'Exercise',
          'Housework',
          'Other',
        ],
        layout: 'grid',
      },
    ],
    [
      {
        id: 'mood',
        label: 'How are you feeling right now?',
        options: ['Very low', 'Low', 'Good', 'Very good'],
        layout: 'radio',
      },
      {
        id: 'impact',
        label: 'How much are symptoms affecting your day?',
        options: [
          'Not at all',
          'A little',
          'Somewhat',
          'Quite a bit',
          'A lot',
          'Unsure',
        ],
        layout: 'grid',
      },
    ],
  ],
};
// Deterministic fictional fixtures, scoped to this adapter instance. No patient data.
export function createMockApi(
  scenario: DemoScenario = 'normal',
  latency = 450,
): EmaApi {
  let participant: Participant = {
    id: 'demo-alex',
    firstName: 'Alex',
    email: 'alex@example.com',
    reminders: true,
    checkInTimes: { ...defaultCheckInTimes },
  };
  const token = 'demo-session';
  let signedIn = false;
  // Fictional history: 5 of the 6 check-ins on days 1 and 2 were completed.
  const completedBeforeToday = 5;
  const study: Study = {
    id: 'ema-demo-study',
    day: 3,
    totalDays: provisionalProtocol.burstLengthDays,
    completedInBurst: completedBeforeToday,
    checkIns:
      scenario === 'empty'
        ? []
        : [
            {
              id: 'day3-slot1',
              slot: 1,
              time: displayCheckInTime(defaultCheckInTimes[1]),
              status: 'completed',
            },
            {
              id: 'day3-slot2',
              slot: 2,
              time: displayCheckInTime(defaultCheckInTimes[2]),
              status: 'available',
            },
            {
              id: 'day3-slot3',
              slot: 3,
              time: displayCheckInTime(defaultCheckInTimes[3]),
              status: 'upcoming',
            },
          ],
  };
  const receipts = new Map<string, { submission: string; receipt: Receipt }>();
  const wait = () =>
    new Promise<void>((resolve) => setTimeout(resolve, latency));
  function authorize(value: string) {
    if (!signedIn || value !== token)
      throw new AppError(
        'auth',
        'Your session has expired. Please sign in again.',
      );
  }
  const session = () => ({ token, participant: { ...participant } });
  return {
    async signIn(email, password) {
      await wait();
      const errors = validateLogin(email, password);
      if (errors.email || errors.password)
        throw new AppError('validation', 'Check your email and password.');
      if (password === 'wrongpass')
        throw new AppError('auth', 'Email or password is incorrect.');
      signedIn = true;
      participant = { ...participant, email: email.trim().toLowerCase() };
      return session();
    },
    async restoreSession(value) {
      await wait();
      if (value !== token) throw new AppError('auth', 'Please sign in again.');
      signedIn = true;
      return session();
    },
    async signOut(value) {
      await wait();
      authorize(value);
      signedIn = false;
    },
    async getStudy(value) {
      await wait();
      authorize(value);
      if (scenario === 'load-error')
        throw new AppError(
          'network',
          'Study data could not be loaded. Please try again.',
        );
      return {
        ...study,
        completedInBurst:
          completedBeforeToday +
          study.checkIns.filter((c) => c.status === 'completed').length,
        checkIns: study.checkIns.map((c) => ({ ...c })),
      };
    },
    async getQuestionnaire(value, id) {
      await wait();
      authorize(value);
      if (!study.checkIns.some((c) => c.id === id && c.status === 'available'))
        throw new AppError('conflict', 'This check-in is not available.');
      return demoQuestionnaire;
    },
    async submit(value, submission) {
      await wait();
      authorize(value);
      validateSubmission(demoQuestionnaire, submission.answers);
      if (submission.questionnaireVersion !== demoQuestionnaire.version)
        throw new AppError(
          'conflict',
          'The questionnaire changed. Please start again.',
        );
      const fingerprint = JSON.stringify(submission);
      const existing = receipts.get(submission.idempotencyKey);
      if (existing) {
        if (existing.submission !== fingerprint)
          throw new AppError(
            'conflict',
            'This submission key has already been used.',
          );
        return existing.receipt;
      }
      const checkIn = study.checkIns.find((c) => c.id === submission.checkInId);
      if (!checkIn || checkIn.status !== 'available')
        throw new AppError('conflict', 'This check-in is no longer available.');
      if (scenario === 'submit-error')
        throw new AppError(
          'network',
          'Your check-in could not be saved. Your answers are still here. Please try again.',
        );
      const receipt = {
        id: `receipt-${submission.idempotencyKey}`,
        completedAt: new Date().toISOString(),
      };
      checkIn.status = 'completed';
      receipts.set(submission.idempotencyKey, {
        submission: fingerprint,
        receipt,
      });
      return receipt;
    },
    async setCheckInTimes(value, times) {
      await wait();
      authorize(value);
      if (!validCheckInTimes(times))
        throw new AppError('validation', checkInTimesRule());
      participant = { ...participant, checkInTimes: { ...times } };
      for (const checkIn of study.checkIns) {
        if (checkIn.status !== 'completed')
          checkIn.time = displayCheckInTime(times[checkIn.slot]);
      }
      return { ...participant, checkInTimes: { ...times } };
    },
    async setReminders(value, enabled) {
      await wait();
      authorize(value);
      participant = { ...participant, reminders: enabled };
      return { ...participant };
    },
  };
}
