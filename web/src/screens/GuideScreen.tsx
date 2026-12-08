import { useApp } from '../application/AppProvider';
import { useRouter } from '../application/router';
import { Button, Screen, ScreenTitle } from '../design/components';
import { StudyVideo } from '../design/StudyVideo';

export function GuideScreen() {
  const { studyVideoUrl } = useApp();
  const { navigate } = useRouter();
  return (
    <Screen
      footer={
        <Button
          label="Back to Home"
          onClick={() => navigate({ name: 'home' })}
        />
      }
    >
      <ScreenTitle>About the EMA Study</ScreenTitle>
      {studyVideoUrl && <StudyVideo url={studyVideoUrl} />}
      <h3 className="se-subtitle">Three check-ins each day</h3>
      <p>
        Complete your first, second, and third check-ins at times that fit your
        routine over seven days. Available check-ins show a Start button on
        Home. Each check-in stays open for two hours.
      </p>
      <h3 className="se-subtitle">Complete your check-in</h3>
      <p>
        Choose an answer to each question, then tap Continue. You can go back to
        change answers before submitting. A confirmation appears when your
        check-in is saved.
      </p>
      <h3 className="se-subtitle">Track your progress</h3>
      <p>
        Home shows which day of the study you are on and how many check-ins you
        have completed. Your Profile has your reminder and check-in time
        settings.
      </p>
    </Screen>
  );
}
