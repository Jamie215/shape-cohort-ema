import { useCallback } from 'react';
import { useApp, useResource } from '../application/AppProvider';
import { useRouter } from '../application/router';
import {
  Button,
  Card,
  Progress,
  ResourceState,
  Screen,
  ScreenTitle,
} from '../design/components';
import { CheckInRow } from '../design/CheckInRow';
import { Icon } from '../design/Icon';
import { Study, checkInsInBurst } from '../domain/models';

/**
 * True until the first check-in of a burst is done: the day-1 card then
 * points new participants to the Help tab.
 */
function isNewToBurst(study: Study): boolean {
  return study.day === 1 && study.completedInBurst === 0;
}

function burstMessage(study: Study): string | undefined {
  const { checkIns, day, totalDays, completedInBurst } = study;
  if (
    day === 1 &&
    completedInBurst === 0 &&
    checkIns.length > 0 &&
    checkIns.every((c) => c.status === 'upcoming')
  ) {
    const first = new Date(checkIns[0]!.scheduledAt);
    return `Your burst starts on ${first.toLocaleDateString('en-CA', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })}.`;
  }
  if (
    day === totalDays &&
    checkIns.every((c) => c.status === 'completed' || c.status === 'missed')
  )
    return 'You have finished this burst. Thank you for taking part!';
  return undefined;
}

export function HomeScreen() {
  const { api, participant, demo, studyVideoUrl } = useApp();
  const { navigate } = useRouter();
  const load = useCallback(() => api.getStudy(), [api]);
  const { state, reload } = useResource(load);
  return (
    <Screen>
      <ScreenTitle>Hello, {participant.firstName}</ScreenTitle>
      {state.status !== 'ready' ? (
        <ResourceState
          loading={state.status === 'loading'}
          message={state.status === 'error' ? state.message : undefined}
          retry={reload}
        />
      ) : (
        <>
          <Card className="se-study-card">
            <span className="se-primary">
              <Icon name="calendar" size={32} />
            </span>
            <div className="se-grow se-stack-xs">
              <p className="se-question">
                Day {state.data.day} of {state.data.totalDays}
              </p>
              <p className="se-small">
                {state.data.checkIns.length} check-ins today
                {demo ? ' • Test data' : ''}
              </p>
              <p className="se-small">
                {state.data.completedInBurst} of {checkInsInBurst(state.data)}{' '}
                check-ins completed so far
              </p>
              <Progress
                value={state.data.day / state.data.totalDays}
                label={`Study day ${state.data.day} of ${state.data.totalDays}`}
              />
            </div>
          </Card>
          {isNewToBurst(state.data) && (
            <Card className="se-stack-sm">
              <p className="se-question">New to the study?</p>
              <p>
                {studyVideoUrl
                  ? 'Watch the short video and see how check-ins work.'
                  : 'See how check-ins work and when to complete them.'}
              </p>
              <Button
                label="Open the study guide"
                variant="secondary"
                onClick={() => navigate({ name: 'guide' })}
              />
            </Card>
          )}
          <section className="se-stack-md" aria-labelledby="se-today">
            <h3 id="se-today" className="se-subtitle">
              Today’s check-ins
            </h3>
            {burstMessage(state.data) && (
              <p className="se-notice se-notice--info" role="status">
                {burstMessage(state.data)}
              </p>
            )}
            {state.data.checkIns.length ? (
              <div className="se-stack-sm">
                {state.data.checkIns.map((c) => (
                  <CheckInRow
                    key={c.id}
                    checkIn={c}
                    dayStart={state.data.checkIns[0]?.scheduledAt}
                    onStart={() =>
                      navigate({ name: 'questionnaire', checkIn: c })
                    }
                  />
                ))}
              </div>
            ) : (
              <Card>
                <p>No check-ins scheduled today.</p>
                <p className="se-small se-muted">
                  Your next check-in will appear here when available.
                </p>
              </Card>
            )}
          </section>
        </>
      )}
    </Screen>
  );
}
