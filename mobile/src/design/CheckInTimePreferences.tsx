import { TimeField } from './TimeField';
import { useState } from 'react';
import { View } from 'react-native';
import { useBusyAction } from '../application/useBusyAction';
import { useCompactLayout } from './useCompactLayout';
import { CheckInTimes, SLOTS, slotLabel } from '../domain/models';
import {
  checkInTimesRule,
  defaultCheckInTimes,
  validCheckInTimes,
} from '../domain/checkInTimes';
import { Button, Card, Notice, Typography, layout } from './components';
import { tokens as t } from './tokens';

export function CheckInTimePreferences({
  saved,
  onSave,
  demo,
  disabled = false,
}: {
  saved?: CheckInTimes;
  onSave: (times: CheckInTimes) => Promise<void>;
  demo: boolean;
  disabled?: boolean;
}) {
  const stacked = useCompactLayout();
  const current = saved ?? defaultCheckInTimes;
  const [draft, setDraft] = useState<CheckInTimes>({ ...current });
  const [success, setSuccess] = useState(false);
  const { busy, error, setError, pendingRef, run } = useBusyAction();
  const changed = SLOTS.some((slot) => draft[slot] !== current[slot]);
  async function save() {
    if (pendingRef.current) return;
    setSuccess(false);
    if (!validCheckInTimes(draft)) {
      setError(checkInTimesRule());
      return;
    }
    await run(async () => {
      await onSave({ ...draft });
      setSuccess(true);
    });
  }
  return (
    <Card style={{ gap: t.space.lg }}>
      <Typography variant="question" accessibilityRole="header">
        Check-in times
      </Typography>
      <Typography variant="small" style={{ color: t.color.muted }}>
        Choose times that fit your routine.
      </Typography>
      {SLOTS.map((slot) => (
        <View
          key={slot}
          style={{
            flexDirection: stacked ? 'column' : 'row',
            alignItems: stacked ? 'stretch' : 'center',
            justifyContent: 'space-between',
            gap: t.space.sm,
          }}
        >
          <Typography variant="question">{slotLabel[slot]} check-in</Typography>
          <TimeField
            label={`${slotLabel[slot]} check-in time`}
            value={draft[slot]}
            disabled={busy || disabled}
            onChange={(text) => {
              setDraft((old) => ({ ...old, [slot]: text }));
              setError(undefined);
              setSuccess(false);
            }}
          />
        </View>
      ))}
      <Typography variant="small" style={{ color: t.color.muted }}>
        Local time · Times can cross midnight. Completed check-ins stay
        unchanged.
      </Typography>
      <View style={layout.row}>
        <Button
          label="Cancel"
          variant="secondary"
          disabled={!changed || busy || disabled}
          style={layout.grow}
          onPress={() => {
            setDraft({ ...current });
            setError(undefined);
            setSuccess(false);
          }}
        />
        <Button
          label="Save times"
          disabled={!changed || disabled}
          busy={busy}
          style={layout.grow}
          onPress={() => void save()}
        />
      </View>
      {error && <Notice message={error} />}
      {success && (
        <Notice
          kind="success"
          message={
            demo
              ? 'Check-in times saved for this demo session. No notifications are sent.'
              : 'Check-in time preferences saved.'
          }
        />
      )}
    </Card>
  );
}
