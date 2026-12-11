---
name: schedule-change
description: Change when check-ins happen, open, close or count toward a day in the SHAPE EMA app (burst schedule, check-in times, closing windows, late answers, current day, reminders). Use for any edit to web/src/domain/schedule.ts, checkInTimes.ts or protocol settings that affect timing.
---

# Change the check-in schedule

Schedule logic is where real participants get missed check-ins. Every change
needs unit tests for time zones, daylight saving and midnight crossings
(CLAUDE.md, Rules). Commands run from `web/`.

## Where things are

- `web/src/domain/schedule.ts`: burst days, local dates, `scheduleDay`,
  `scheduleBurst`, `statusAt`, `currentDay`, `fixOpenedCheckIns`
- `web/src/domain/checkInTimes.ts`: default times and validation
- `web/src/domain/protocol.ts`: protocol settings
- `web/tests/schedule.test.ts`: existing cases (copy their style)

Tests run in `America/Toronto` (set in `web/vite.config.ts`), so DST dates are
real Toronto dates. In 2026: spring forward Sun 8 March (02:00 → 03:00), fall
back Sun 1 November (02:00 → 01:00).

## Test checklist

For the behaviour you change, cover each case that applies:
- [ ] an ordinary day
- [ ] a check-in after midnight (belongs to the day that started before it)
- [ ] a check-in exactly at midnight
- [ ] month end and year end
- [ ] spring forward: a time that doesn't exist that day
- [ ] fall back: a repeated time; a 25-hour day
- [ ] a closing window that crosses midnight or a DST change (count real time)
- [ ] the last check-in of the day
- [ ] times changed mid-burst (already-opened or completed check-ins are kept)
- [ ] late answers allowed vs not

Write the test first and watch it fail on the old code.

## Done when

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test
pnpm validate-config dev-config/*.json
pnpm test:e2e
```

Report each command's result. If the change alters what participants see,
update `README.md` or `web/docs/` in the same change. Notification text stays
neutral (no study name, health or identity details).
