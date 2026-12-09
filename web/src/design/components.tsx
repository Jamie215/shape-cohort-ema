import { ReactNode, useEffect, useRef } from 'react';
import { useRouter } from '../application/router';
import { CheckIn } from '../domain/models';

export function Button({
  label,
  onClick,
  variant = 'primary',
  disabled = false,
  busy = false,
  className,
}: {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  busy?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`se-btn se-btn--${variant}${className ? ` ${className}` : ''}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      {busy && <span className="se-spinner" aria-hidden="true" />}
      {busy ? 'Please wait…' : label}
    </button>
  );
}

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`se-card${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className="se-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className="se-progress__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * A ring with one segment per check-in today, in slot order from 12 o'clock.
 * Colours follow the check-in rows: green completed, grey missed.
 */
export function CheckInDonut({ checkIns }: { checkIns: CheckIn[] }) {
  const done = checkIns.filter((c) => c.status === 'completed').length;
  const total = checkIns.length;
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  // A small gap between segments acts as the divider.
  const gap = total > 1 ? 4 : 0;
  const length = circumference / total - gap;
  return (
    <div
      className="se-donut"
      role="img"
      aria-label={`Today: ${done} of ${total} check-ins completed`}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        {checkIns.map((c, i) => (
          <circle
            key={c.id}
            className={`se-donut__seg se-donut__seg--${c.status}`}
            cx="32"
            cy="32"
            r={radius}
            strokeDasharray={`${length} ${circumference - length}`}
            // Start at 12 o'clock (the circle starts at 3 o'clock) and
            // centre the gap between segments.
            strokeDashoffset={
              circumference / 4 - (i * circumference) / total - gap / 2
            }
          />
        ))}
      </svg>
      <span className="se-donut__label" aria-hidden="true">
        <span className="se-donut__count">
          {done}/{total}
        </span>
        <span className="se-donut__caption">today</span>
      </span>
    </div>
  );
}

/**
 * One segment per study day: past days filled, today marked, future empty.
 * Before the burst starts, every day is empty and none is marked.
 */
export function DayTrack({
  day,
  totalDays,
  started = true,
}: {
  day: number;
  totalDays: number;
  started?: boolean;
}) {
  const current = started ? day : 0;
  return (
    <div
      className="se-daytrack"
      role="progressbar"
      aria-label={
        started
          ? `Study day ${day} of ${totalDays}`
          : `Burst not started, ${totalDays} days`
      }
      aria-valuemin={0}
      aria-valuemax={totalDays}
      aria-valuenow={current}
    >
      {Array.from({ length: totalDays }, (_, i) => {
        const n = i + 1;
        const when = n < current ? 'past' : n === current ? 'today' : 'future';
        return (
          <span
            key={n}
            className={`se-daytrack__seg se-daytrack__seg--${when}`}
          />
        );
      })}
    </div>
  );
}

export function Notice({
  message,
  kind = 'error',
}: {
  message: string;
  kind?: 'error' | 'info' | 'success';
}) {
  return (
    <p
      className={`se-notice se-notice--${kind}`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {message}
    </p>
  );
}

export function ResourceState({
  loading,
  message,
  retry,
}: {
  loading?: boolean;
  message?: string;
  retry?: () => void;
}) {
  return (
    <div className="se-resource">
      {loading ? (
        <p role="status" className="se-resource__loading">
          <span className="se-spinner se-spinner--large" aria-hidden="true" />
          Loading…
        </p>
      ) : (
        <>
          <p role="alert">{message}</p>
          {retry && <Button label="Try again" onClick={retry} />}
        </>
      )}
    </div>
  );
}

/**
 * The heading of a screen. After the participant moves to another screen,
 * focus moves here, so screen readers announce the new screen. Not on first
 * load, so the app never pulls focus away from the host page.
 */
export function ScreenTitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { navigated } = useRouter();
  useEffect(() => {
    if (navigated) ref.current?.focus({ preventScroll: true });
  }, [navigated]);
  return (
    <h2
      ref={ref}
      tabIndex={-1}
      className={`se-title${className ? ` ${className}` : ''}`}
    >
      {children}
    </h2>
  );
}

/** One screen: scrolling content, and an optional footer that stays visible. */
export function Screen({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="se-screen">
      <div className="se-screen__content">{children}</div>
      {footer && (
        <div className="se-screen__footer">
          <div className="se-screen__footer-inner">{footer}</div>
        </div>
      )}
    </div>
  );
}
