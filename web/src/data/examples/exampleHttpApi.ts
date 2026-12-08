import { EmaApi } from '../contracts';
import { AppError } from '../../domain/models';
import {
  decode,
  checkParticipant,
  checkStudy,
  checkQuestionnaire,
  checkReceipt,
} from '../decoders';

/**
 * EXAMPLE adapter: how EmPOWER could implement EmaApi over HTTP.
 *
 * It is a starting point, not a description of an existing server. The paths
 * below are proposals (see docs/INTEGRATION.md). Change the paths, and map
 * field names if EmPOWER's differ, but keep the `decode` checks so mismatched
 * data shows a clear error instead of a broken screen.
 *
 * Sign-in belongs to the host: by default the browser sends EmPOWER's own
 * session cookie (credentials: 'include'). If EmPOWER uses tokens instead,
 * pass `headers` to add one to every request.
 */
export interface ExampleHttpApiOptions {
  /** HTTPS base URL, e.g. https://portal.example.ca/api/ema */
  baseUrl: string;
  /** Extra headers per request, e.g. { Authorization: `Bearer ${token}` }. */
  headers?: () => Record<string, string> | Promise<Record<string, string>>;
  /** Milliseconds before a request gives up. Default 15 000. */
  timeoutMs?: number;
}

export function createExampleHttpApi(options: ExampleHttpApiOptions): EmaApi {
  const { baseUrl, headers, timeoutMs = 15_000 } = options;
  if (!/^https:\/\//.test(baseUrl))
    throw new AppError('configuration', 'API base URL must use HTTPS.');
  const root = baseUrl.replace(/\/$/, '');

  async function request(
    path: string,
    body?: unknown,
    method = body === undefined ? 'GET' : 'POST',
  ): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${root}${path}`, {
        method,
        signal: controller.signal,
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(await headers?.()),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (!response.ok)
        throw new AppError(
          response.status === 401
            ? 'auth'
            : response.status === 409
              ? 'conflict'
              : 'network',
          response.status === 401
            ? 'Your session has ended. Please sign in again.'
            : response.status === 409
              ? 'This check-in is no longer available.'
              : 'The request could not be completed. Please try again.',
        );
      if (response.status === 204) return undefined;
      return await response.json();
    } catch (error) {
      if (error instanceof AppError) throw error;
      // Never show server or network details to participants.
      throw new AppError(
        'network',
        'Unable to connect. Check your connection and try again.',
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    getParticipant: async () =>
      decode(await request('/v1/participant'), checkParticipant),
    getStudy: async () => decode(await request('/v1/study'), checkStudy),
    getQuestionnaire: async (id) =>
      decode(
        await request(`/v1/check-ins/${encodeURIComponent(id)}/questionnaire`),
        checkQuestionnaire,
      ),
    submit: async (submission) =>
      decode(
        await request(
          `/v1/check-ins/${encodeURIComponent(submission.checkInId)}/submissions`,
          submission,
        ),
        checkReceipt,
      ),
    setReminders: async (enabled) =>
      decode(
        await request(
          '/v1/participant/preferences',
          { reminders: enabled },
          'PATCH',
        ),
        checkParticipant,
      ),
    setCheckInTimes: async (times) =>
      decode(
        await request(
          '/v1/participant/preferences',
          { checkInTimes: times },
          'PATCH',
        ),
        checkParticipant,
      ),
  };
}
