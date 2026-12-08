import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { createExampleHttpApi } from '../src/data/examples/exampleHttpApi';

describe('example HTTP adapter', () => {
  const fetchMock = vi.fn();
  const original = globalThis.fetch;
  beforeEach(() => {
    globalThis.fetch = fetchMock;
    fetchMock.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterAll(() => {
    globalThis.fetch = original;
  });
  const json = (body: unknown, status = 200) => ({
    ok: status < 400,
    status,
    json: async () => body,
  });

  test('rejects insecure configuration', () => {
    expect(() => createExampleHttpApi({ baseUrl: 'http://x.ca' })).toThrow(
      'HTTPS',
    );
  });

  test('uses the host’s session, encodes IDs and checks responses', async () => {
    fetchMock.mockResolvedValue(json({ steps: [] }));
    const api = createExampleHttpApi({
      baseUrl: 'https://portal.example.ca/api/',
      headers: () => ({ Authorization: 'Bearer host-token' }),
    });
    await expect(api.getQuestionnaire('id/unsafe')).rejects.toMatchObject({
      code: 'configuration',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://portal.example.ca/api/v1/check-ins/id%2Funsafe/questionnaire',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.objectContaining({
          Authorization: 'Bearer host-token',
        }),
      }),
    );
  });

  test('maps 401 to session end and hides server details', async () => {
    const api = createExampleHttpApi({ baseUrl: 'https://x.ca' });
    fetchMock.mockResolvedValueOnce(json({}, 401));
    await expect(api.getStudy()).rejects.toMatchObject({ code: 'auth' });
    fetchMock.mockResolvedValueOnce(json({}, 409));
    await expect(api.getStudy()).rejects.toMatchObject({ code: 'conflict' });
    fetchMock.mockRejectedValueOnce(new Error('private server detail'));
    await expect(api.getStudy()).rejects.toMatchObject({
      code: 'network',
      message: 'Unable to connect. Check your connection and try again.',
    });
  });

  test('sends preference changes as PATCH', async () => {
    const participant = {
      id: 'p',
      firstName: 'Alex',
      email: 'alex@example.com',
      reminders: false,
    };
    fetchMock.mockResolvedValue(json(participant));
    const api = createExampleHttpApi({ baseUrl: 'https://x.ca' });
    expect(await api.setReminders(false)).toEqual(participant);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://x.ca/v1/participant/preferences',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ reminders: false }),
      }),
    );
  });
});
