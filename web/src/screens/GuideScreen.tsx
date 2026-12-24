import { useApp } from '../application/AppProvider';
import { Screen, ScreenTitle } from '../design/components';
import { StudyVideo } from '../design/StudyVideo';

/** The Help tab: why the study runs, the guide video and how to take part. */
export function GuideScreen() {
  const { studyVideoUrl } = useApp();
  return (
    <Screen>
      <div className="se-stack-xs">
        <ScreenTitle>Help</ScreenTitle>
        <p>How the EMA study works</p>
      </div>
      <p>
        Your check-ins help us understand how your pain and symptoms change
        throughout the day.
      </p>
      {studyVideoUrl && <StudyVideo url={studyVideoUrl} />}
      <h3 className="se-subtitle">Three check-ins each day</h3>
      <p>
        Complete your first, second, and third check-ins at times that fit your
        routine over seven days. Available check-ins show a Start button on
        Home. Each check-in stays open until 5 minutes before the next one, and
        the third stays open for two hours.
      </p>
      <p>
        Your seven days begin on the day you complete your first check-in. Once
        a check-in closes, it can no longer be answered and counts as missed.
      </p>
      <h3 className="se-subtitle">Complete your check-in</h3>
      <p>
        Choose an answer to each question, then tap Continue. You can go back to
        change answers before submitting. A confirmation appears when your
        check-in is saved.
      </p>
      <h3 className="se-subtitle">Track your progress</h3>
      <p>
        On Home, the circle shows today’s three check-ins: a green part for each
        one you completed and a grey part for each one you missed. The bar below
        the day shows which of the seven days you are on. Your Profile has your
        reminder and check-in time settings.
      </p>
    </Screen>
  );
}
