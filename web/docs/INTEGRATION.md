# Integration guide for EmPOWER

This guide is for the EmPOWER developer who adds the SHAPE Cohort EMA
check-ins to the EmPOWER portal. It works like the 3D body map handover:
you get our code and connect its ends to your platform. The difference is
that this app **reads and writes**. It needs the participant's schedule and
progress from you, not only a place to send answers.

You connect one object, the **adapter**. You never need to edit or rebuild
our code to wire it up.

## What you receive

| File                     | What it is                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| `dist-lib/shape-ema.js`  | The whole app in one JavaScript module (React included). Built with `pnpm build:lib`.        |
| `dist-lib/shape-ema.css` | Its styles. Every rule is scoped under `.shape-ema`, so it cannot change your pages.         |
| `public/sw-reminders.js` | Sample service worker for push reminders (optional; see [Reminders](#reminders-web-push)).   |
| `dev-config/*.json`      | Fictional test configurations and `sample-api-responses.json`, an example of every response. |
| `src/`                   | Readable TypeScript source, if you prefer to build it into your own app.                     |

## 1. Show the app on a page

Any framework, or none:

```html
<link rel="stylesheet" href="/static/shape-ema/shape-ema.css" />
<div id="ema"></div>
<script type="module">
  import { mountShapeEma } from '/static/shape-ema/shape-ema.js';
  import { empowerAdapter } from '/static/your-code/ema-adapter.js';

  const unmount = mountShapeEma(document.getElementById('ema'), {
    api: empowerAdapter,
    onSessionExpired: () => location.assign('/login'),
    studyVideoUrl: 'https://…/study-guide.mp4', // optional
    profileUrl: 'https://www.empowerhealthresearch.ca', // optional
  });
</script>
```

If your portal uses React, you can render `<ShapeEmaApp api={…} />` from
`src/App.tsx` instead.

Good to know:

- The app does **not** change the page address and adds no global styles. It
  only listens for the participant returning to the page (to refresh Home)
  and for leaving with unsaved answers, so it will not interfere with your routing.
- It is designed for phones first (360 px wide and up) and caps its content
  at 480 px on larger screens. Your page needs a mobile viewport tag:
  `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- Font: it uses Inter if your page has it, otherwise the system font. To use
  your own: `.shape-ema { --se-font: 'Your Font', sans-serif; }`.
- Height: the app is at least one screen tall, so on a short screen its tab
  bar sits at the bottom of the phone. Longer screens grow and scroll. If
  your page has a header or footer around the app, subtract its height so
  the tab bar is in view without scrolling. Set this on the app's container
  (or any element around it); a media query can use a different value for
  each layout:

  ```css
  #ema {
    --se-min-height: calc(100svh - 64px); /* below a 64 px header */
  }
  ```

  `100svh` is the screen height with the browser's address bar showing. It
  does not change while scrolling, so nothing jumps. Use `auto` to switch the
  minimum off.

- The app is always part of your portal, never a separate app. Participants
  may add your portal to their phone's Home Screen and open it from that
  icon. The icon and the web app manifest (the small file that describes it)
  are yours. Reopening from the icon can bring back an old page, so the app
  asks for fresh check-ins each time the participant returns.
- `unmount()` removes it, if your page stays loaded while the participant
  moves elsewhere.

## 2. Write the adapter

The adapter is an object with six functions. Each returns a promise. The
full definition, with comments, is `EmaApi` in `src/data/contracts.ts`.

| Function                      | When the app calls it                                                                                                  | Return                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `getParticipant()`            | On start                                                                                                               | `Participant`                           |
| `getStudy()`                  | Each time Home or the confirmation opens, when a check-in opens or closes, and when the participant returns to the app | `Study`: today's check-ins and progress |
| `getQuestionnaire(checkInId)` | When a check-in is started                                                                                             | `Questionnaire`                         |
| `submit(submission)`          | When answers are submitted                                                                                             | `Receipt`                               |
| `setReminders(enabled)`       | When the Reminders switch changes                                                                                      | The updated `Participant`               |
| `setCheckInTimes(times)`      | When new times are saved                                                                                               | The updated `Participant`               |

Sign-in is yours. The adapter calls your API with your own session, for
example a cookie the browser sends automatically. There is no token in the
contract.

`src/data/examples/exampleHttpApi.ts` is a working starting point. If your
API matches the paths it proposes, the whole adapter is:

```js
import { createExampleHttpApi } from '/static/shape-ema/shape-ema.js';
export const empowerAdapter = createExampleHttpApi({
  baseUrl: 'https://portal.example.ca/api/ema',
});
```

If your field names differ, convert them in the adapter and keep the
`decode(…)` checks from the example. They turn data that does not match into
a clear message in the browser console, instead of a broken screen.

### Errors

Throw `AppError` (exported by `shape-ema.js`) with one of these codes:

| Code         | Meaning                                      | What the participant sees                                                |
| ------------ | -------------------------------------------- | ------------------------------------------------------------------------ |
| `auth`       | The EmPOWER session has ended                | "Your session has ended…"; `onSessionExpired` runs once                  |
| `conflict`   | Check-in no longer open, or already answered | Your message, that the answers were not saved, and a button back to Home |
| `network`    | Anything temporary                           | Your message, with "Try again"                                           |
| `validation` | The request was refused as invalid           | Your message                                                             |

Any other error shows "Something went wrong. Please try again." Write each `conflict`
message as a full sentence. Never put
server details in messages: participants see them.

## 3. The data

Example of every response: `dev-config/sample-api-responses.json`. The
TypeScript definitions are in `src/domain/models.ts`.

**Participant**

```json
{
  "id": "test-alex",
  "firstName": "Alex",
  "email": "alex@example.com",
  "reminders": true,
  "checkInTimes": { "1": "08:00", "2": "13:00", "3": "20:00" }
}
```

`checkInTimes` are the participant's preferred local times (24-hour clock)
for the first, second and third check-in. They may cross midnight, for
example 22:00, 02:00, 08:00 for someone on night shifts. If you leave the
field out, the app shows 08:00, 13:00 and 20:00.

Check the minimum gap between times only when a participant **saves** new
times. The app accepts times that were saved earlier even if they are closer
together, so a later change to the minimum gap never locks anyone out.

**Study**: the current burst, as of now.

```json
{
  "id": "burst-1",
  "day": 3,
  "totalDays": 7,
  "completedInBurst": 5,
  "checkIns": [
    {
      "id": "day3-slot1",
      "slot": 1,
      "scheduledAt": "2026-10-06T08:00:00-04:00",
      "closesAt": "2026-10-06T12:55:00-04:00",
      "status": "completed"
    }
  ]
}
```

- `checkIns` lists the current study day's check-ins, in order.
- `scheduledAt` is when the check-in opens, as a full timestamp with time
  zone. The app shows it in the phone's local time.
- `closesAt` is required: when the check-in's answer window closes, as a
  full timestamp with time zone, or `null` if it never closes. Home uses it
  to tell the participant how long they have ("open until 12:55 PM").
- `status` is one of:
  - `available`: open now; the app shows **Start**;
  - `upcoming`: not open yet;
  - `completed`: answered;
  - `missed`: its window closed without an answer.
- `completedInBurst` counts answered check-ins across the whole burst.
- `id` can be any text that is unique within the burst. The test adapter uses
  `day<N>-slot<S>`.

**Questionnaire**: the questions, in steps (pages). Each question is
single-choice. `layout` is `radio` (a list) or `grid` (tiles). See
`dev-config/demo-questionnaire.json`. Those are **demo questions only**, not
the approved study instrument.

**Submission** (what the app sends):

```json
{
  "checkInId": "day3-slot2",
  "studyDay": 3,
  "slot": 2,
  "scheduledAt": "2026-10-06T13:00:00-04:00",
  "timeZone": "America/Toronto",
  "questionnaireVersion": "demo-v1",
  "answers": { "pain": "Mild pain", "location": "Hands" },
  "idempotencyKey": "5f0c…"
}
```

`studyDay`, `slot` and `scheduledAt` repeat what you sent for this check-in.
`timeZone` is the phone's time zone.

The analysis needs these stored with **every** saved check-in:

| Store                  | Why                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| Participant            | Whose answers they are                                                                                       |
| `studyDay` and `slot`  | Which of the 21 check-ins it is. The calendar date is not enough: an overnight study day covers two dates    |
| `scheduledAt`          | When it was due                                                                                              |
| Time completed         | When it was answered. Use **your server's** clock, as a phone's can be wrong, and return it as `completedAt` |
| `timeZone`             | To work out the local time and date                                                                          |
| `questionnaireVersion` | Which wording the participant saw                                                                            |
| `answers`              | The answers                                                                                                  |

Your server must also:

- save it **once**. If the same `idempotencyKey` arrives again with the same
  answers (a retry after a lost connection), return the original receipt;
- refuse it with `conflict` if the check-in is not open or already answered;
- refuse it with `conflict` if `studyDay`, `slot` or `scheduledAt` do not
  match that check-in in your schedule. If your check-in IDs are reused while
  day 1 waits for a first answer (`day1-slot2` on Monday, then on Tuesday),
  this stops Monday's answers being saved to Tuesday;
- check that every answer is one of that question's options.

**Receipt**: `{ "id": "…", "completedAt": "2026-10-06T13:12:40-04:00" }`.

### The schedule rules

Your server decides which day it is and each check-in's status, because it
is the source of truth. Our rules, as the app's test adapter applies them,
are in `src/domain/schedule.ts`, with tests for midnight crossings and
daylight-saving changes in `tests/schedule.test.ts`. If your backend runs
JavaScript or TypeScript you can reuse that file; otherwise it documents the
expected behaviour:

- The burst starts at the participant's **first completed check-in**. The
  study day of that check-in is day 1, and check-ins skipped earlier that day
  are missed. Until then, send day 1: if a day's last check-in closes with
  nothing answered, day 1 moves to the next date. So nobody loses study days
  before they begin. `startWhenAnswered` in `schedule.ts` does this.
- A study day starts at its first check-in. Later check-ins whose time is
  earlier on the clock fall on the next calendar date.
- A check-in closes 5 minutes before the next check-in of the same study
  day opens. The third check-in of a day is open for 2 hours. Late answers
  are not accepted: a check-in that closes without an answer is `missed`.
- A check-in that has already opened keeps its closing time, even if the
  participant then changes the time of the next one.
- The current day is the first day whose last check-in has not closed yet.
- Changing times only moves check-ins that have not opened yet.

These values are **provisional** (`src/domain/protocol.ts`) until the
research team confirms them.

### Check your data before wiring anything

Export one fictional participant's data in the shape above and run:

```bash
pnpm validate-config path/to/your-sample.json
```

It lists every field that does not match, for example
`study.checkIns[0].scheduledAt must be an ISO 8601 timestamp`.

## 4. Try it without your backend

`createConfigApi(config)` (exported by `shape-ema.js`) is an adapter that
serves a test configuration and remembers changes, so you can see the app
working in your portal before your API is ready:

```js
import { mountShapeEma, createConfigApi } from '/static/shape-ema/shape-ema.js';
const config = await (
  await fetch('/static/shape-ema/test-account.json')
).json();
mountShapeEma(element, { api: createConfigApi(config), demo: true });
```

`e2e/host.html` in this repository does exactly this.

## Reminders (web push)

Optional, and it needs the study's **privacy review** before it is switched
on (see below). Without it, the Reminders switch only saves the preference,
and you can send reminders another way (for example email).

How it works: when a participant turns Reminders on, their browser asks for
permission and creates a _push subscription_ (an address for this device).
The app hands it to you. At each check-in time, your server sends a push to
that address, and the service worker shows a notification.

1. Create a VAPID key pair (the standard key pair for web push) on your
   server. Keep the private key on the server.
2. Serve `public/sw-reminders.js` from your own site, for example at
   `/sw-reminders.js`. Browsers only accept a service worker from the page's
   own origin.
3. Pass a reminder channel when mounting:

   ```js
   import { createWebPushReminders } from '/static/shape-ema/shape-ema.js';
   mountShapeEma(element, {
     api: empowerAdapter,
     reminders: createWebPushReminders({
       serviceWorkerUrl: '/sw-reminders.js',
       vapidPublicKey: 'B…', // your public key, base64url
       saveSubscription: (subscription) => yourApi.saveDevice(subscription),
       deleteSubscription: (endpoint) => yourApi.forgetDevice(endpoint),
     }),
   });
   ```

4. On your server, send a push to each saved subscription at the
   participant's check-in times, with a standard web push library. The
   payload may only contain a link back to your site, e.g.
   `{ "url": "/ema" }`. The text shown is fixed in the worker: title
   "Reminder", body "You have a new check-in." It never names the study or
   anything about health or identity, because it can appear on a lock screen.

Limits:

- **iPhone and iPad:** web push works only after the participant adds your
  site to their Home Screen and opens it from there (iOS 16.4 or later). Your
  portal needs a web app manifest for that. The app tells the participant
  this if they try to turn reminders on in Safari.
- **Privacy:** push messages travel through the browser maker's service
  (Apple, Google or Mozilla), which may be outside Canada. The content is
  encrypted and neutral, but the use of these services must be approved in
  the privacy review first.

## Content Security Policy

If your portal sets a Content Security Policy, the app needs:

- `script-src`: wherever you serve `shape-ema.js`;
- `style-src`: wherever you serve `shape-ema.css`. (Progress bar widths are
  set from script, which a Content Security Policy allows without
  `'unsafe-inline'`.);
- `img-src data:`: the confirmation artwork is embedded in the script;
- `media-src`: your video host, if you pass `studyVideoUrl`;
- `worker-src 'self'`: only if you use push reminders.

## Open questions for EmPOWER

1. Which front-end framework does the portal use? Would you rather use the
   built file or the source?
2. How does the adapter know who is signed in: a session cookie, or a token
   we should add to each request?
3. Can you share a sample (fictional) export of one participant's study data,
   so we can run `pnpm validate-config` and find differences early?
4. Can your server send web push (VAPID keys, a scheduler)? Can the portal be
   added to an iPhone Home Screen (web app manifest)?
5. Do you set a Content Security Policy? Which of the needs above are a
   problem?
6. When a participant opens the portal from a Home Screen icon, are they still
   signed in? On iPhone the icon can keep its own sign-in, separate from
   Safari. After signing in again, do they come back to the check-ins page?
7. How tall are the portal's header and footer around the app on phones, and
   are any of them fixed to the screen? That sets `--se-min-height`.
