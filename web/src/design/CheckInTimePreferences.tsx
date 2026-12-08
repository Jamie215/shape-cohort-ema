import { useRef, useState } from 'react';
import { CheckInTimes, SLOTS, errorMessage } from '../domain/models';
import {
  checkInTimesRule,
  defaultCheckInTimes,
  validCheckInTimes,
} from '../domain/checkInTimes';
import { Button, Card, Notice } from './components';
import { TimeField } from './TimeField';
import { slotLabel } from './format';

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
  const current = saved ?? defaultCheckInTimes;
  const [draft, setDraft] = useState<CheckInTimes>({ ...current });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState(false);
  const pending = useRef(false);
  const changed = SLOTS.some((slot) => draft[slot] !== current[slot]);
  async function save() {
    if (pending.current) return;
    setSuccess(false);
    if (!validCheckInTimes(draft)) {
      setError(checkInTimesRule());
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await onSave({ ...draft });
      setSuccess(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <Card className="se-stack-md">
      <h3 className="se-question">Check-in times</h3>
      <p className="se-small se-muted">Choose times that fit your routine.</p>
      {SLOTS.map((slot) => (
        <div key={slot} className="se-time-row">
          <span className="se-question">{slotLabel[slot]} check-in</span>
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
        </div>
      ))}
      <p className="se-small se-muted">
        Local time · Times can cross midnight. Check-ins that are already open
        or done keep their time.
      </p>
      <div className="se-row-buttons">
        <Button
          label="Cancel"
          variant="secondary"
          disabled={!changed || busy || disabled}
          onClick={() => {
            setDraft({ ...current });
            setError(undefined);
            setSuccess(false);
          }}
        />
        <Button
          label="Save times"
          disabled={!changed || disabled}
          busy={busy}
          onClick={() => void save()}
        />
      </div>
      {error && <Notice message={error} />}
      {success && (
        <Notice
          kind="success"
          message={
            demo
              ? 'Check-in times saved in this test session. No reminders are sent.'
              : 'Check-in time preferences saved.'
          }
        />
      )}
    </Card>
  );
}
