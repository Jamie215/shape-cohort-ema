import { useRef, useState } from 'react';
import { useApp } from '../application/AppProvider';
import { Notice, Screen, ScreenTitle } from '../design/components';
import { CheckInTimePreferences } from '../design/CheckInTimePreferences';
import { Icon } from '../design/Icon';
import { errorMessage } from '../domain/models';

export function ProfileScreen() {
  const {
    participant,
    updateReminders,
    updateCheckInTimes,
    demo,
    reminders,
    profileUrl,
  } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const pending = useRef(false);
  async function changeReminders(enabled: boolean) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    setMessage(undefined);
    try {
      await updateReminders(enabled);
      setMessage(
        !reminders
          ? demo
            ? 'Preference saved in this test session. No reminders are sent.'
            : 'Reminder preference saved.'
          : enabled
            ? 'Reminders are on for this device.'
            : 'Reminders are off.',
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <Screen>
      <div className="se-stack-xs">
        <ScreenTitle>Your profile</ScreenTitle>
        <p>Manage your study preferences</p>
      </div>
      <div className="se-card se-stack-md">
        <div className="se-inline">
          <span className="se-avatar" aria-hidden="true">
            {participant.firstName.charAt(0)}
          </span>
          <span className="se-grow se-break">{participant.email}</span>
        </div>
        {profileUrl && (
          <a
            className="se-link"
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Update your account details
            <Icon name="external-link" size={16} />
            <span className="se-visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      <div className="se-preference">
        <span className="se-round-icon" aria-hidden="true">
          <Icon name="bell" size={20} />
        </span>
        <label className="se-grow se-stack-xs" htmlFor="se-reminders">
          <span className="se-question">Reminders</span>
          <span className="se-muted">Get reminders for each check-in</span>
        </label>
        <input
          id="se-reminders"
          type="checkbox"
          role="switch"
          className="se-switch"
          checked={participant.reminders}
          disabled={busy}
          onChange={(event) => void changeReminders(event.target.checked)}
        />
      </div>
      {error && <Notice message={error} />}
      {message && <Notice message={message} kind="success" />}
      <CheckInTimePreferences
        saved={participant.checkInTimes}
        demo={!!demo}
        disabled={busy}
        onSave={async (times) => {
          pending.current = true;
          setBusy(true);
          setMessage(undefined);
          setError(undefined);
          try {
            await updateCheckInTimes(times);
          } finally {
            pending.current = false;
            setBusy(false);
          }
        }}
      />
    </Screen>
  );
}
