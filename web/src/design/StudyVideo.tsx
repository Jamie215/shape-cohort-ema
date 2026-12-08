import { useState } from 'react';
import { Button, Notice } from './components';
import { Icon } from './Icon';

/** The study guide video, loaded only when the participant asks for it. */
export function StudyVideo({ url }: { url: string }) {
  const [opened, setOpened] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (opened)
    return (
      <div className="se-stack-sm">
        <video
          key={attempt}
          className="se-video"
          src={url}
          controls
          autoPlay
          playsInline
          preload="metadata"
          aria-label="EMA study guide video"
          onError={() => setFailed(true)}
        />
        {failed && (
          <>
            <Notice message="The video could not load. Check your connection and try again." />
            <Button
              label="Retry video"
              variant="secondary"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            />
          </>
        )}
      </div>
    );
  return (
    <button
      type="button"
      className="se-video-card"
      aria-label="Play study guide video"
      onClick={() => setOpened(true)}
    >
      <span className="se-eyebrow">
        <Icon name="video" />
        Study video guide
      </span>
      <span className="se-subtitle">How to use the application</span>
      <span className="se-muted">
        Learn about your three check-ins and choose times that fit your routine,
        including overnight.
      </span>
      <span className="se-video-card__play">
        <Icon name="play" />
        Play video
      </span>
    </button>
  );
}
