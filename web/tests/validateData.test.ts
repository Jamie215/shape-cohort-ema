import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { validateData } from '../src/data/validateData';

const dir = join(import.meta.dirname, '..', 'dev-config');

describe('validate-config', () => {
  test.each(readdirSync(dir).filter((f) => f.endsWith('.json')))(
    'dev-config/%s matches the schema',
    (file) => {
      const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      expect(validateData(data).problems).toEqual([]);
    },
  );

  test('recognises each kind of file', () => {
    expect(validateData({ steps: [] }).kind).toBe('questionnaire');
    expect(validateData({ burst: {} }).kind).toBe('test configuration');
    expect(validateData({ study: {} }).kind).toBe('API responses');
    expect(validateData([]).kind).toBe('unknown');
    expect(validateData({ other: 1 }).kind).toBe('unknown');
  });

  test('lists every problem in a broken export', () => {
    const { problems } = validateData({
      participant: { id: 'p', firstName: 'Alex', reminders: 'yes' },
      study: {
        id: 's',
        day: 2,
        totalDays: 7,
        completedInBurst: 3,
        checkIns: [{ id: 'a', slot: 1, time: '8:00 AM', status: 'done' }],
      },
    });
    expect(problems).toEqual([
      'participant.email must be non-empty text',
      'participant.reminders must be true or false',
      'study.checkIns[0].scheduledAt must be an ISO 8601 timestamp, e.g. 2026-10-06T13:00:00-04:00',
      'study.checkIns[0].closesAt must be an ISO 8601 timestamp or null, e.g. 2026-10-06T19:55:00-04:00',
      'study.checkIns[0].status must be one of completed, available, upcoming, missed',
    ]);
  });

  test('closesAt is required, may be null, and must follow scheduledAt', () => {
    const study = (closesAt: unknown) => ({
      study: {
        id: 's',
        day: 2,
        totalDays: 7,
        completedInBurst: 3,
        checkIns: [
          {
            id: 'a',
            slot: 1,
            scheduledAt: '2026-10-06T08:00:00-04:00',
            ...(closesAt === undefined ? {} : { closesAt }),
            status: 'available',
          },
        ],
      },
    });
    expect(validateData(study('2026-10-06T12:55:00-04:00')).problems).toEqual(
      [],
    );
    expect(validateData(study(null)).problems).toEqual([]);
    expect(validateData(study(undefined)).problems).toEqual([
      'study.checkIns[0].closesAt must be an ISO 8601 timestamp or null, e.g. 2026-10-06T19:55:00-04:00',
    ]);
    expect(validateData(study('2026-10-06T07:00:00-04:00')).problems).toEqual([
      'study.checkIns[0].closesAt must be after scheduledAt',
    ]);
  });
});
