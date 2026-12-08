# Verification: 8 December 2026

Web version, run against fictional test configurations. This is not a
production release, and it has not been connected to EmPOWER.

Run in a Linux container with Node.js 24.23.0 and pnpm 11.19.0, from `web/`.

| Check                                       | Result                                                      |
| ------------------------------------------- | ----------------------------------------------------------- |
| `pnpm format:check` (Prettier)              | Passed                                                      |
| `pnpm lint` (ESLint)                        | Passed, no warnings                                         |
| `pnpm typecheck` (TypeScript)               | Passed                                                      |
| `pnpm test` (Vitest)                        | Passed: 8 files, 62 tests                                   |
| `pnpm validate-config dev-config/*.json`    | Passed: all 8 files match the schema                        |
| `pnpm build` (development preview)          | Passed                                                      |
| `pnpm build:lib` (handover file)            | Passed: `shape-ema.js` 265 KB (85 KB gzipped), CSS 10 KB    |
| `pnpm test:e2e` (Playwright, Chromium)      | Passed: 6 tests (3 at iPhone 13 size, 3 at Pixel 7 size)    |
| Real phones (iPhone Safari, Android Chrome) | Not run: no devices in this environment                     |
| VoiceOver / TalkBack                        | Not run                                                     |
| Inside EmPOWER's portal / real backend      | Not run: the adapter is EmPOWER's to write                  |
| Web push delivery                           | Not run: needs EmPOWER's push server and the privacy review |

## What the tests cover

- **Schedule** (run in the America/Toronto time zone): daytime and overnight
  days, a check-in exactly at midnight, the spring daylight-saving change
  (02:30 does not exist and moves to 03:30, still a real 2 hours after the
  previous check-in), the autumn change (local times kept; the repeated
  01:30 uses its first occurrence), the 2-hour window edges, which day is
  shown, and changed times only moving check-ins not yet open.
- **Test-config adapter, both directions**: answers mark check-ins completed
  and count towards the burst; retries with the same key return the same
  receipt; reused keys, closed check-ins, incomplete answers and old
  questionnaire versions are refused; saved times and reminder preferences
  read back; state survives a reload until reset.
- **Data checks**: every problem is reported with its field path; console
  messages name fields only, never values.
- **Screens**: Home progress; load error and Try again; session end calls the
  host once; questionnaire step gating, answers kept on Back, a single save
  despite repeated taps, a retry with the same key after a failure, the
  leave-with-answers dialog and the page-close warning; Profile time
  validation, failure, Cancel and save; reminders registering the device
  before saving the preference, and staying off when notifications are
  blocked. Focus moves to each new screen's heading after navigation, but
  not on first load.
- **Web push helper**: the Home Screen explanation when push is unavailable,
  blocked permission, and subscribing with the host's key.
- **Phone-size browser test**: the handover file loaded into a bare host page
  completes a check-in, changes times and shows an overnight schedule, with
  no script errors, nothing wider than the screen, footer buttons in view,
  all buttons at least 44 px tall, and the host's own styles unchanged.

## Not covered

Real iOS Safari and Android Chrome (Playwright used Chromium with phone
screen size, touch and user agent), screen readers, very large text
settings, slow or offline networks, and the guide video with approved
media. Screenshots in [PREVIEWS.md](PREVIEWS.md) are browser captures.
