// SHAPE Cohort EMA: sample reminder service worker.
//
// EmPOWER serves this file from their own site (e.g. /sw-reminders.js).
// It shows a reminder when EmPOWER's server sends a push message.
//
// Privacy: the text is fixed and neutral. It never names the study, a health
// condition or the participant, because it can appear on a lock screen. The
// push payload may only carry a link back to EmPOWER's own site.

const TITLE = 'Reminder';
const BODY = 'You have a new check-in.';

self.addEventListener('push', (event) => {
  let path = '/';
  try {
    const data = event.data ? event.data.json() : null;
    if (data && typeof data.url === 'string') path = data.url;
  } catch {
    // Not JSON: ignore the payload and use the default link.
  }
  event.waitUntil(
    self.registration.showNotification(TITLE, {
      body: BODY,
      tag: 'check-in',
      data: { path },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Only ever open a page on this site, whatever the payload said.
  let target = new URL(self.registration.scope);
  try {
    const url = new URL(event.notification.data?.path ?? '/', target);
    if (url.origin === target.origin) target = url;
  } catch {
    // Invalid link: open the site's start page.
  }
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((w) => w.url === target.href);
        return open ? open.focus() : self.clients.openWindow(target.href);
      }),
  );
});
