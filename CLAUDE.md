# CLAUDE.md

Guidance for Claude Code (and other contributors) working in this repository.

## Project

SHAPE Cohort EMA: a mobile-first React + TypeScript web app that runs inside
EmPOWER's portal. Participants complete three check-ins a day during 7-day
bursts. EmPOWER owns sign-in, the backend and data storage; this repo owns
the app, the `EmaApi` contract and the integration guide. Handover follows
the 3d_bodymap model: EmPOWER's developer copies the code in and links the
ends (`web/docs/INTEGRATION.md`).

## Layout

- `web/` is the app and its own pnpm workspace root. Run all commands there.
- `web/src/domain` models, validation, protocol settings and the burst
  schedule (`schedule.ts`); `src/data` the `EmaApi`/`ReminderChannel`
  contracts, decoders, the test-config adapter (`configApi.ts`) and the
  example HTTP adapter; `src/application` app state and the in-memory
  router; `src/design` shared components; `src/screens` screens;
  `src/styles.css` all styles, scoped under `.shape-ema` with `se-` classes.
- `web/dev-config/` fictional test configurations; `web/demo/` the stand-in
  host page; `web/e2e/` Playwright smoke tests; `web/public/sw-reminders.js`
  the sample push service worker.
- Screens depend on `EmaApi`, never on `fetch`. New backend needs go behind
  that interface, so the test-config adapter keeps working.
- No URL routing and no global styles: the app must not interfere with the
  host portal.
- Documentation is Markdown only.

## Commands (from `web/`)

- Install: `pnpm install --frozen-lockfile` (Node 24, pnpm 11.19.0)
- All checks: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`
- Phone-size browser tests: `pnpm test:e2e`
- Builds: `pnpm build` (demo site), `pnpm build:lib` (handover file in
  `dist-lib/`)
- Check data files against the schema: `pnpm validate-config <file.json>`

## Rules

- Never commit real participant data. Test configurations, fixtures and
  screenshots use fictional people only.
- Notification and lock-screen text stays neutral: no study name, health or
  identity details.
- No third-party analytics, crash reporting or new push services without a
  privacy review (data must stay in Canada). Web push via browser push
  services needs that review before it is enabled.
- Schedule logic (time zones, daylight saving, midnight crossings) needs unit
  tests for those cases. Tests run in `America/Toronto`.
- Conventional Commits; one logical change per commit; work on a branch.

## Hooks and permissions (`.claude/settings.json`)

- `.claude/hooks/guard-bash.sh` blocks `git push` to `main` (or while on `main`).
- `.claude/hooks/format-edited-file.sh` runs Prettier on each file Claude
  edits under `web/`, so `pnpm format:check` passes.
- The install, check, test and build commands run without a permission prompt.

## Skills (`.claude/skills/`)

- `schedule-change`: test checklist for any change to check-in timing.
