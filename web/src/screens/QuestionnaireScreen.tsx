import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, useResource } from '../application/AppProvider';
import { useRouter } from '../application/router';
import {
  AppError,
  Answers,
  CheckIn,
  Submission,
  errorMessage,
} from '../domain/models';
import { stepComplete, validateSubmission } from '../domain/validation';
import {
  Button,
  Notice,
  Progress,
  ResourceState,
  Screen,
  ScreenTitle,
} from '../design/components';
import { ConfirmDialog } from '../design/ConfirmDialog';
import { Icon } from '../design/Icon';
import { deviceTimeZone, randomId, slotLabel } from '../design/format';

export function QuestionnaireScreen({
  checkIn,
  studyDay,
}: {
  checkIn: CheckIn;
  studyDay: number;
}) {
  const { api, expire } = useApp();
  const { navigate } = useRouter();
  const load = useCallback(
    () => api.getQuestionnaire(checkIn.id),
    [api, checkIn.id],
  );
  const { state, reload } = useResource(load);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState('');
  /** Set when the server refuses the answers for good (a 'conflict'). */
  const [refused, setRefused] = useState<string>();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const pending = useRef(false);
  const retry = useRef<
    { fingerprint: string; submission: Submission } | undefined
  >(undefined);
  // The check-in has closed or was already answered: trying again cannot
  // work, so the only way on is back to Home.
  const closed =
    refused ??
    (state.status === 'error' && state.code === 'conflict'
      ? state.message
      : undefined);
  const unsaved = !closed && Object.keys(answers).length > 0;

  // Warn before the page is closed or reloaded with answers not yet saved.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const questions =
    state.status === 'ready' ? (state.data.steps[step] ?? []) : [];
  const complete = stepComplete(questions, answers);
  const total = state.status === 'ready' ? state.data.steps.length : 0;
  const finalStep = state.status === 'ready' && step === total - 1;

  function select(id: string, answer: string) {
    if (pending.current) return;
    setAnswers((old) => ({ ...old, [id]: answer }));
    setError(undefined);
  }
  function back() {
    if (pending.current) return;
    if (step > 0 && !closed) {
      setStep((n) => n - 1);
      setError(undefined);
      setStatus(`Step ${step} of ${total}`);
    } else if (unsaved) setConfirmLeave(true);
    else navigate({ name: 'home' });
  }
  async function next() {
    if (state.status !== 'ready' || !complete || pending.current) return;
    if (!finalStep) {
      setStep((n) => n + 1);
      setStatus(`Step ${step + 2} of ${total}`);
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      validateSubmission(state.data, answers);
      // Send the same submission while the answers are unchanged, so a retry
      // after a lost response cannot save the check-in twice.
      const fingerprint = JSON.stringify(answers);
      if (retry.current?.fingerprint !== fingerprint)
        retry.current = {
          fingerprint,
          submission: {
            checkInId: checkIn.id,
            studyDay,
            slot: checkIn.slot,
            scheduledAt: checkIn.scheduledAt,
            timeZone: deviceTimeZone(),
            questionnaireVersion: state.data.version,
            answers,
            idempotencyKey: randomId(),
          },
        };
      const receipt = await api.submit(retry.current.submission);
      pending.current = false;
      navigate({ name: 'confirmation', checkIn, receipt });
      return;
    } catch (e) {
      if (e instanceof AppError && e.code === 'auth') expire();
      else if (e instanceof AppError && e.code === 'conflict')
        setRefused(`${e.message} These answers were not saved.`);
      else setError(errorMessage(e));
    }
    pending.current = false;
    setBusy(false);
  }

  return (
    <>
      <Screen
        footer={
          closed ? (
            <Button
              label="Back to Home"
              onClick={() => navigate({ name: 'home' })}
            />
          ) : state.status === 'ready' ? (
            <div className="se-row-buttons se-row-buttons--weighted">
              <Button
                label="Back"
                variant="secondary"
                onClick={back}
                disabled={busy}
              />
              <Button
                label={finalStep ? 'Submit check-in' : 'Continue'}
                onClick={() => void next()}
                disabled={!complete}
                busy={busy}
              />
            </div>
          ) : undefined
        }
      >
        <div className="se-header">
          <button
            type="button"
            className="se-icon-btn"
            aria-label="Back"
            onClick={back}
            disabled={busy}
          >
            <Icon name="arrow-left" />
          </button>
          <ScreenTitle className="se-header__title">
            {slotLabel[checkIn.slot]} check-in
          </ScreenTitle>
          <span className="se-header__spacer" />
        </div>
        <p className="se-visually-hidden" role="status">
          {status}
        </p>
        {closed ? (
          <Notice message={closed} />
        ) : state.status !== 'ready' ? (
          <ResourceState
            loading={state.status === 'loading'}
            message={state.status === 'error' ? state.message : undefined}
            retry={reload}
          />
        ) : (
          <>
            <div className="se-stack-sm">
              <p className="se-small">
                Step {step + 1} of {total}
              </p>
              <Progress
                value={(step + 1) / total}
                label={`Step ${step + 1} of ${total}`}
              />
            </div>
            {state.data.demo && (
              <p className="se-small se-muted">
                Demo questions • for preview only
              </p>
            )}
            {questions.map((q) => (
              <fieldset key={q.id} className="se-question-group">
                <legend className="se-question">{q.label}</legend>
                <div
                  className={
                    q.layout === 'grid' ? 'se-choices--grid' : 'se-choices'
                  }
                >
                  {q.options.map((option) => (
                    <label
                      key={option}
                      className={`se-choice${q.layout === 'grid' ? ' se-choice--tile' : ''}`}
                    >
                      <input
                        type="radio"
                        name={`${checkIn.id}-${q.id}`}
                        value={option}
                        checked={answers[q.id] === option}
                        disabled={busy}
                        onChange={() => select(q.id, option)}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            {!complete && (
              <p className="se-small se-muted">
                Choose an answer for each question to continue.
              </p>
            )}
            {error && <Notice message={error} />}
          </>
        )}
      </Screen>
      <ConfirmDialog
        open={confirmLeave}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false);
          navigate({ name: 'home' });
        }}
      />
    </>
  );
}
