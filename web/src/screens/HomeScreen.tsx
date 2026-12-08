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
import { StudyVideo } from '../design/StudyVideo';
import { Study, checkInsInBurst } from '../domain/models';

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
          <section className="se-stack-md" aria-labelledby="se-today">
            <h3 id="se-today" className="se-subtitle">
              Today’s check-ins
            </h3>
            <p>
              Help us understand how your pain and symptoms change throughout
              the day
            </p>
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
          <section className="se-stack-md" aria-labelledby="se-about">
            <h3 id="se-about" className="se-subtitle">
              About the EMA Study
            </h3>
            {studyVideoUrl && <StudyVideo url={studyVideoUrl} />}
            <Button
              label="Read the study guide"
              variant="secondary"
              onClick={() => navigate({ name: 'guide' })}
            />
          </section>
        </>
      )}
    </Screen>
  );
}
