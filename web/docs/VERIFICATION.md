# Verification: 24 December 2026

Web version, run against fictional test configurations. This is not a
production release, and it has not been connected to EmPOWER.

Run in a Linux container with Node.js 22.24.0 and pnpm 11.19.0, from `web/`.
The project asks for Node 24; pnpm warned about the older version, and every
check still ran.

| Check                                       | Result                                                      |
| ------------------------------------------- | ----------------------------------------------------------- |
| `pnpm format:check` (Prettier)              | Passed                                                      |
| `pnpm lint` (ESLint)                        | Passed, no warnings                                         |
| `pnpm typecheck` (TypeScript)               | Passed                                                      |
| `pnpm test` (Vitest)                        | Passed: 9 files, 111 tests                                  |
| `pnpm validate-config dev-config/*.json`    | Passed: all 10 files match the schema                       |
| `pnpm build` (development preview)          | Passed                                                      |
| `pnpm build:lib` (handover file)            | Passed: `shape-ema.js` 271 KB (87 KB gzipped), CSS 11 KB    |
| `pnpm test:e2e` (Playwright, Chromium)      | Passed: 26 tests (13 at iPhone 13 size, 13 at Pixel 7 size) |
| Real phones (iPhone Safari, Android Chrome) | Not run: no devices in this environment                     |
| Opened from a Home Screen icon              | Not run: needs real phones and EmPOWER's portal             |
| VoiceOver / TalkBack                        | Not run                                                     |
| Inside EmPOWER's portal / real backend      | Not run: the adapter is EmPOWER's to write                  |
| Web push delivery                           | Not run: needs EmPOWER's push server and the privacy review |

## What the tests cover

- **Schedule** (run in the America/Toronto time zone): daytime and overnight
  days, a check-in exactly at midnight, the spring daylight-saving change
  (02:30 does not exist and moves to 03:30, still a real 2 hours after the
  previous check-in), the autumn change (local times kept; the repeated
  01:30 uses its first occurrence), window edges (closing 5 minutes before
  the next check-in, 2 hours for the third, real time across a
  daylight-saving change), which day is shown, and changed times only moving
  check-ins not yet open while open ones keep their closing time.
- **Burst start**: day 1 waits for the first completed check-in, whichever of
  the three it is; unanswered days do not count; overnight, midnight, month
  end, year end and both daylight-saving changes; times changed before the
  start.
- **Test-config adapter, both directions**: answers mark check-ins completed
  and count towards the burst; retries with the same key return the same
  receipt; reused keys, closed check-ins, incomplete answers and old
  questionnaire versions are refused; saved times and reminder preferences
  read back; state survives a reload until reset.
- **Study day and time**: sent with every answer; answers that do not match
  the check-in's day, slot or scheduled time are refused.
- **Home stays up to date**: refreshes when a check-in opens or closes and when
  the participant returns, keeps the screen if that fails and tries again,
  and stops when the app is removed.
- **Data checks**: every problem is reported with its field path; console
  messages name fields only, never values.
- **Screens**: Home progress; the day-1 card that links to Help, and its
  removal after the first check-in; the Help tab; load error and Try again;
  session end calls the host once; questionnaire step gating, answers kept on Back, a single save
  despite repeated taps, a retry with the same key after a failure, the
  way back to Home when a check-in has closed, the leave-with-answers dialog and the page-close warning; Profile time
  validation, failure, Cancel and save; reminders registering the device
  before saving the preference, and staying off when notifications are
  blocked. Focus moves to each new screen's heading after navigation, but
  not on first load.
- **Web push helper**: the Home Screen explanation when push is unavailable,
  blocked permission, and subscribing with the host's key.
- **Phone-size browser test**: the handover file loaded into a bare host page
  completes a check-in, starts a burst after unanswered days, handles a
  check-in that closes while answering, changes times, shows an overnight schedule and
  follows the day-1 card to Help, with no script errors, nothing wider than
  the screen, footer buttons in view, all buttons at least 44 px tall, and
  the host's own styles unchanged.
- **Screen height**: on a small phone, a tall phone, landscape and desktop
  sizes, the tab bar reaches the bottom of the screen; a host offset for its
  header fits header and app on one screen; `auto` turns the minimum off;
  long content scrolls without the tab bar covering it.

## Not covered

Real iOS Safari and Android Chrome (Playwright used Chromium with phone
screen size, touch and user agent), screen readers, very large text
settings, slow or offline networks, the guide video with approved media,
and the address bar sliding in and out on real phones (Playwright has no
browser toolbar, so `svh` equals the screen height there). Screenshots in
[PREVIEWS.md](PREVIEWS.md) are browser captures.
