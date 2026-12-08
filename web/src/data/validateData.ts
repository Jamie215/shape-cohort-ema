import {
  checkParticipant,
  checkQuestionnaire,
  checkReceipt,
  checkStudy,
} from './decoders';
import { checkTestConfig } from './testConfig';

export interface ValidationReport {
  kind: 'test configuration' | 'API responses' | 'questionnaire' | 'unknown';
  problems: string[];
}

/**
 * Checks a JSON file against this app's schema. It accepts:
 * - a test configuration (has "burst"), as in dev-config/test-account.json;
 * - a set of API responses, with any of "participant", "study",
 *   "questionnaire" and "receipt", as in dev-config/sample-api-responses.json;
 * - a single questionnaire (has "steps").
 */
export function validateData(data: unknown): ValidationReport {
  if (!data || typeof data !== 'object' || Array.isArray(data))
    return { kind: 'unknown', problems: ['The file must hold a JSON object.'] };
  const value = data as Record<string, unknown>;
  if ('burst' in value)
    return { kind: 'test configuration', problems: checkTestConfig(value) };
  if ('steps' in value)
    return { kind: 'questionnaire', problems: checkQuestionnaire(value) };
  const parts = [
    ['participant', checkParticipant],
    ['study', checkStudy],
    ['questionnaire', checkQuestionnaire],
    ['receipt', checkReceipt],
  ] as const;
  const present = parts.filter(([key]) => key in value);
  if (!present.length)
    return {
      kind: 'unknown',
      problems: [
        'Found none of: burst, steps, participant, study, questionnaire, receipt.',
      ],
    };
  return {
    kind: 'API responses',
    problems: present.flatMap(([key, check]) => check(value[key], key)),
  };
}
