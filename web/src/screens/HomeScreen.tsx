import { useCallback } from 'react';
import { useApp, useResource } from '../application/AppProvider';
import { useStudyRefresh } from '../application/useStudyRefresh';
import { useRouter } from '../application/router';
import {
  Button,
  Card,
  CheckInDonut,
  DayTrack,
  ResourceState,
  Screen,
  ScreenTitle,
} from '../design/components';
import { CheckInRow } from '../design/CheckInRow';
import { burstNotStarted, burstStartLabel, nextStep } from '../design/format';
import { Study, checkInsInBurst } from '../domain/models';

/**
 * True until the first check-in of a burst is done: the day-1 card then
 * points new participants to the Help tab.
 */
function isNewToBurst(study: Study): boolean {
  return study.day === 1 && study.completedInBurst === 0;
}

function burstMessage(study: Study): string | undefined {
  const { checkIns, day, totalDays } = study;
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
  const { state, reload, refresh } = useResource(load);
  useStudyRefresh(state.status === 'ready' ? state.data : undefined, refresh);
  const started = state.status === 'ready' && !burstNotStarted(state.data);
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
            {started && state.data.checkIns.length > 0 && (
              <CheckInDonut checkIns={state.data.checkIns} />
            )}
            <div className="se-grow se-stack-xs">
              <p className="se-question">
                {started
                  ? `Day ${state.data.day} of ${state.data.totalDays}`
                  : `Starts ${burstStartLabel(state.data)}`}
              </p>
              <DayTrack
                day={state.data.day}
                totalDays={state.data.totalDays}
                started={started}
              />
              {started && (
                <p className="se-small se-muted">
                  {state.data.completedInBurst} of {checkInsInBurst(state.data)}{' '}
                  check-ins this burst
                </p>
              )}
              {nextStep(state.data) && (
                <p className="se-small se-next-step">{nextStep(state.data)}</p>
              )}
              {demo && <p className="se-small">Test data</p>}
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
                      navigate({
                        name: 'questionnaire',
                        checkIn: c,
                        studyDay: state.data.day,
                      })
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
