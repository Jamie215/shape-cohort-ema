import { useCallback } from 'react';
import { useApp, useResource } from '../application/AppProvider';
import { useRouter } from '../application/router';
import {
  Button,
  ResourceState,
  Screen,
  ScreenTitle,
} from '../design/components';
import { CheckInRow } from '../design/CheckInRow';
import { slotLabel } from '../design/format';
import { CheckIn } from '../domain/models';
import art from '../assets/art-complete.webp';

export function ConfirmationScreen({ checkIn }: { checkIn: CheckIn }) {
  const { api, participant, demo } = useApp();
  const { navigate } = useRouter();
  const load = useCallback(() => api.getStudy(), [api]);
  const { state, reload } = useResource(load);
  const next =
    state.status === 'ready'
      ? state.data.checkIns.find(
          (c) => c.status === 'upcoming' || c.status === 'available',
        )
      : undefined;
  return (
    <Screen
      footer={
        <Button
          label="Back to Home"
          onClick={() => navigate({ name: 'home' })}
        />
      }
    >
      <ScreenTitle className="se-centered">Check-in complete!</ScreenTitle>
      <img className="se-art" src={art} alt="" width={200} height={200} />
      <p className="se-centered">
        Thank you, {participant.firstName}! Your{' '}
        {slotLabel[checkIn.slot].toLowerCase()} check-in is complete.
      </p>
      <section className="se-stack-md se-gap-top" aria-labelledby="se-next">
        <h3 id="se-next" className="se-subtitle">
          What’s next?
        </h3>
        {state.status !== 'ready' ? (
          <ResourceState
            loading={state.status === 'loading'}
            message={state.status === 'error' ? state.message : undefined}
            retry={reload}
          />
        ) : next ? (
          <>
            <p>
              {demo
                ? 'Your next scheduled check-in'
                : participant.reminders
                  ? 'We will remind you at your next check-in'
                  : 'Your next check-in (reminders are off)'}
            </p>
            <CheckInRow
              checkIn={next}
              showStatus={false}
              dayStart={state.data.checkIns[0]?.scheduledAt}
            />
          </>
        ) : (
          <p>You’re all done for today. Thank you for checking in.</p>
        )}
        {demo && (
          <p className="se-small se-muted">
            Saved in this test session. No reminders are sent.
          </p>
        )}
      </section>
    </Screen>
  );
}
