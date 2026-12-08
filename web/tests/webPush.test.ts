import { afterEach, describe, expect, test, vi } from 'vitest';
import { createWebPushReminders } from '../src/data/webPushReminders';

const options = {
  serviceWorkerUrl: '/sw-reminders.js',
  vapidPublicKey: 'BAEC', // bytes 04 01 02 in base64url
  saveSubscription: vi.fn().mockResolvedValue(undefined),
  deleteSubscription: vi.fn().mockResolvedValue(undefined),
};

function fakeBrowser(permission: NotificationPermission) {
  const subscription = {
    endpoint: 'https://push.example/abc',
    toJSON: () => ({ endpoint: 'https://push.example/abc' }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  };
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(null),
    subscribe: vi.fn().mockResolvedValue(subscription),
  };
  const registration = { pushManager };
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    requestPermission: vi.fn().mockResolvedValue(permission),
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: vi.fn().mockResolvedValue(registration),
      getRegistration: vi.fn().mockResolvedValue(registration),
    },
  });
  return { pushManager, subscription };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('web push reminders', () => {
  test('explains the Home Screen step when the browser cannot do push', async () => {
    const channel = createWebPushReminders(options);
    expect(channel.supported()).toBe(false);
    await expect(channel.enable()).rejects.toMatchObject({
      code: 'permission',
      message: expect.stringContaining('Home Screen'),
    });
  });

  test('stops when the participant blocks notifications', async () => {
    const { pushManager } = fakeBrowser('denied');
    await expect(
      createWebPushReminders(options).enable(),
    ).rejects.toMatchObject({ code: 'permission' });
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  test('subscribes with the host’s key and hands the subscription over', async () => {
    const { pushManager, subscription } = fakeBrowser('granted');
    const channel = createWebPushReminders(options);
    await channel.enable();
    expect(navigator.serviceWorker.register).toHaveBeenCalledWith(
      '/sw-reminders.js',
    );
    const { applicationServerKey, userVisibleOnly } =
      pushManager.subscribe.mock.calls[0]![0];
    expect(userVisibleOnly).toBe(true);
    expect(Array.from(applicationServerKey)).toEqual([4, 1, 2]);
    expect(options.saveSubscription).toHaveBeenCalledWith({
      endpoint: 'https://push.example/abc',
    });
    pushManager.getSubscription.mockResolvedValue(subscription);
    await channel.disable();
    expect(options.deleteSubscription).toHaveBeenCalledWith(
      'https://push.example/abc',
    );
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
});
