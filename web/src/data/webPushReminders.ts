import { AppError } from '../domain/models';
import { ReminderChannel } from './contracts';

/**
 * Web push reminders: the browser half.
 *
 * The other half lives with EmPOWER: they keep the VAPID key pair (the public
 * key is passed here, the private key never leaves their server), store each
 * device's subscription, and send a push at each participant's check-in times.
 * The service worker (public/sw-reminders.js) must be served from EmPOWER's
 * own site, because browsers only allow a page's own origin to register one.
 *
 * Limits to know:
 * - iPhone and iPad (iOS 16.4+) only allow web push after the participant
 *   adds EmPOWER's site to their Home Screen and opens it from there.
 * - Push messages pass through the browser maker's push service (Apple,
 *   Google or Mozilla), which may be outside Canada. Payloads are encrypted,
 *   and the sample worker shows only neutral text, but this still needs the
 *   study's privacy review before use.
 */
export interface WebPushOptions {
  /** URL of sw-reminders.js on the host's site, e.g. '/sw-reminders.js'. */
  serviceWorkerUrl: string;
  /** EmPOWER's VAPID public key, base64url-encoded. */
  vapidPublicKey: string;
  /** Send this device's subscription to EmPOWER's server. */
  saveSubscription(subscription: PushSubscriptionJSON): Promise<void>;
  /** Tell EmPOWER's server to forget this device. */
  deleteSubscription(endpoint: string): Promise<void>;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function webPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function createWebPushReminders(
  options: WebPushOptions,
): ReminderChannel {
  return {
    supported: webPushSupported,
    async enable() {
      if (!webPushSupported())
        throw new AppError(
          'permission',
          'This browser cannot show reminders. On iPhone or iPad, add this site to your Home Screen, open it from there, and try again.',
        );
      const permission = await Notification.requestPermission();
      if (permission !== 'granted')
        throw new AppError(
          'permission',
          'Notifications are turned off for this site. Turn them on in your browser settings to get reminders.',
        );
      try {
        const registration = await navigator.serviceWorker.register(
          options.serviceWorkerUrl,
        );
        const subscription =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(options.vapidPublicKey),
          }));
        await options.saveSubscription(subscription.toJSON());
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError(
          'network',
          'Reminders could not be turned on. Please try again.',
        );
      }
    },
    async disable() {
      if (!webPushSupported()) return;
      const registration = await navigator.serviceWorker.getRegistration(
        options.serviceWorkerUrl,
      );
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) return;
      await options.deleteSubscription(subscription.endpoint);
      await subscription.unsubscribe();
    },
  };
}
