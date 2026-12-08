import { useEffect, useId, useRef } from 'react';
import { Button } from './components';

/**
 * A modal question. Uses the browser's <dialog>, which keeps focus inside,
 * hides the rest of the page from screen readers and closes with Escape.
 */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title = 'Leave this check-in?',
  message = 'Your answers will be discarded. You can start this check-in again from Home.',
  cancelLabel = 'Keep answering',
  confirmLabel = 'Discard answers',
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  cancelLabel?: string;
  confirmLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="se-dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      {open && (
        <div className="se-stack-lg">
          <h2 id={titleId} className="se-title">
            {title}
          </h2>
          <p id={messageId}>{message}</p>
          <Button label={cancelLabel} onClick={onCancel} />
          <Button
            label={confirmLabel}
            variant="secondary"
            onClick={onConfirm}
          />
        </div>
      )}
    </dialog>
  );
}
