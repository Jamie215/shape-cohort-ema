# Developer handoff

For the next developer on this repository. For EmPOWER's side of the
handover, read [INTEGRATION.md](INTEGRATION.md).

## Architecture

React 19 and TypeScript (strict), built with Vite. No other runtime
libraries: no router, no state library, no icon font.

| Folder                | Holds                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/domain/`         | Models, answer validation, protocol settings and the burst schedule (`schedule.ts`). Plain TypeScript, no React.               |
| `src/data/`           | The `EmaApi` and `ReminderChannel` contracts, decoders, the test-config adapter, the example HTTP adapter and web push helper. |
| `src/application/`    | `AppProvider` (participant, preferences, session end) and the in-memory router.                                                |
| `src/design/`         | Shared components and icons.                                                                                                   |
| `src/screens/`        | Home, Questionnaire, Confirmation, Profile and Guide (the Help tab).                                                           |
| `src/styles.css`      | All styles, scoped under `.shape-ema`, with `se-` class names.                                                                 |
| `dev-config/`         | Fictional test configurations.                                                                                                 |
| `demo/`, `index.html` | The development preview: a stand-in host page with a configuration picker.                                                     |
| `e2e/`                | Playwright smoke tests and the bare host page they use.                                                                        |

Screens only talk to `EmaApi`. The host passes an implementation to
`mountShapeEma`. In development that is `createConfigApi(testConfig)`,
which serves a JSON test configuration and remembers changes (in
`sessionStorage` in the preview). Every response from a real backend is
checked by the decoders before a screen uses it.

## Decisions

- **No sign-in screens.** Participants are already signed in to EmPOWER. An
  `auth` error from the adapter ends the session and calls the host's
  `onSessionExpired`.
- **No URL routing.** Screens switch in memory, so the app cannot clash with
  the portal's router. The browser Back button leaves the page; unsaved
  answers trigger the browser's "leave page?" warning.
- **Schedule from timestamps.** Check-ins carry `scheduledAt` and
  `closesAt` (ISO 8601).
  The old display strings ("8:00 AM") are gone, so time zones and overnight
  schedules are handled once, in `schedule.ts`.
- **The burst starts at the first completed check-in.** Days before it
  without an answer do not count. Check-ins skipped earlier on day 1 are
  missed. Late answers are not accepted, so a closed check-in is missed.
- **Answers carry their study day and time.** The analysis needs them, and
  EmPOWER's check-in IDs may not contain the day.
- **Always inside the portal.** Participants may open the portal from a Home
  Screen icon, but this is never a separate app.
- **`missed` status.** Needed once statuses follow the real clock.
- **Real HTML controls.** Radio buttons, a checkbox switch, `<dialog>` and
  `<input type="time">`, for screen readers and phone browsers.
- **Bigger text than the design file.** Body text is 16 px (design: 14 px),
  as phone browsers zoom into smaller inputs and 16 px reads better on
  phones.
- **Handover file is self-contained.** React is bundled in (87 KB gzipped
  in total), so any portal can load it. Video and fonts are not bundled; the
  host passes `studyVideoUrl` and may set a font.

## Still needed before release

- EmPOWER: the adapter, their answers to the open questions in
  INTEGRATION.md, and a sample data export to check with
  `pnpm validate-config`.
- Research team: the approved questionnaire, and confirmed protocol values
  (window lengths, minimum gap, what a study day is, when changed times
  apply, reminder times) in `src/domain/protocol.ts`.
- Privacy review of web push before it is enabled; a decision on a backup
  reminder channel.
- The approved study guide video (a direct MP4 address).
- Testing on real phones (iPhone Safari, Android Chrome), with VoiceOver and
  TalkBack, inside EmPOWER's portal. Include opening the portal from a Home
  Screen icon: sign-in is kept, Home shows the right check-ins after the
  phone was locked for some hours, and the tab bar is not hidden behind the
  phone's own controls.
