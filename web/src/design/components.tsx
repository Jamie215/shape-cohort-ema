import { ReactNode, useEffect, useRef } from 'react';
import { useRouter } from '../application/router';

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
