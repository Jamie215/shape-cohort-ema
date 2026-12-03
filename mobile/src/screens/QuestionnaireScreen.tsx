import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { NavigationAction, usePreventRemove } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import { RootStackParams } from '../navigation/types';
import { useApp } from '../application/AppProvider';
import { useBusyAction } from '../application/useBusyAction';
import { useResource } from '../application/useResource';
import {
  Answers,
  AppError,
  Receipt,
  errorMessage,
  slotLabel,
} from '../domain/models';
import { stepComplete, validateSubmission } from '../domain/validation';
import {
  Button,
  Choice,
  IconButton,
  Notice,
  Progress,
  LoadableState,
  Screen,
  Typography,
  layout,
} from '../design/components';
import { ConfirmDialog } from '../design/ConfirmDialog';
import { tokens as t } from '../design/tokens';
import { useCompactLayout } from '../design/useCompactLayout';

/** Splits items into rows of `size`. */
function rows<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );
}
export function QuestionnaireScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, 'Questionnaire'>) {
  const { api, session, expire } = useApp();
  const token = session?.token ?? '';
  const { checkIn } = route.params;
  const load = useCallback(
    () => api.getQuestionnaire(token, checkIn.id),
    [api, token, checkIn.id],
  );
  const { state, reload } = useResource(load);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [receipt, setReceipt] = useState<Receipt>();
  const [leaveAction, setLeaveAction] = useState<NavigationAction>();
  const [discard, setDiscard] = useState(false);
  const { busy, error, setError, pendingRef, run } = useBusyAction();
  const retry = useRef<{ fingerprint: string; key: string } | undefined>(
    undefined,
  );
  const columns = useCompactLayout() ? 2 : 3;
  usePreventRemove(
    !receipt && !discard && Object.keys(answers).length > 0,
    ({ data }) => {
      if (pendingRef.current) {
        AccessibilityInfo.announceForAccessibility(
          'Please wait until your check-in finishes saving.',
        );
        return;
      }
      setLeaveAction(data.action);
    },
  );
  useEffect(() => {
    if (receipt) navigation.replace('Confirmation', { checkIn, receipt });
  }, [receipt, navigation, checkIn]);
  useEffect(() => {
    if (discard && leaveAction) navigation.dispatch(leaveAction);
  }, [discard, leaveAction, navigation]);
  const questions =
    state.status === 'ready' ? (state.data.steps[step] ?? []) : [];
  const complete = stepComplete(questions, answers);
  const finalStep =
    state.status === 'ready' && step === state.data.steps.length - 1;
  function select(id: string, answer: string) {
    setAnswers((old) => ({ ...old, [id]: answer }));
    setError(undefined);
  }
  function back() {
    if (pendingRef.current) return;
    if (step > 0) {
      setStep((n) => n - 1);
      setError(undefined);
    } else navigation.goBack();
  }
  async function next() {
    if (state.status !== 'ready' || !complete || pendingRef.current) return;
    if (!finalStep) {
      setStep((n) => n + 1);
      AccessibilityInfo.announceForAccessibility(
        `Step ${step + 2} of ${state.data.steps.length}`,
      );
      return;
    }
    const questionnaire = state.data;
    await run(
      async () => {
        validateSubmission(questionnaire, answers);
        const fingerprint = JSON.stringify(answers);
        if (retry.current?.fingerprint !== fingerprint)
          retry.current = { fingerprint, key: Crypto.randomUUID() };
        const result = await api.submit(token, {
          checkInId: checkIn.id,
          questionnaireVersion: questionnaire.version,
          answers,
          idempotencyKey: retry.current.key,
        });
        setReceipt(result);
      },
      (e) => {
        if (e instanceof AppError && e.code === 'auth') expire();
        else setError(errorMessage(e));
      },
    );
  }
  return (
    <>
      <Screen
        style={layout.stack}
        footer={
          state.status === 'ready' ? (
            <View style={s.actions}>
              <Button
                label="Back"
                variant="secondary"
                onPress={back}
                disabled={busy}
                style={{ flex: 0.75 }}
              />
              <Button
                label={finalStep ? 'Submit check-in' : 'Continue'}
                onPress={() => void next()}
                disabled={!complete}
                busy={busy}
                style={{ flex: 1 }}
              />
            </View>
          ) : undefined
        }
      >
        <View style={s.header}>
          <IconButton
            name="arrow-left"
            label="Back"
            onPress={back}
            disabled={busy}
          />
          <Typography
            variant="title"
            accessibilityRole="header"
            style={{ flex: 1, textAlign: 'center' }}
          >
            {slotLabel[checkIn.slot]} Check-in
          </Typography>
          <View style={{ width: t.size.touch }} />
        </View>
        {state.status !== 'ready' ? (
          <LoadableState state={state} retry={reload} />
        ) : (
          <>
            <View style={{ gap: t.space.sm }}>
              <Typography variant="small">
                Step {step + 1} of {state.data.steps.length}
              </Typography>
              <Progress
                value={(step + 1) / state.data.steps.length}
                label={`Step ${step + 1} of ${state.data.steps.length}`}
              />
            </View>
            {state.data.demo && (
              <Typography variant="small" style={{ color: t.color.muted }}>
                Demo questions • for preview only
              </Typography>
            )}
            {questions.map((q) => {
              const choices = q.options.map((option) => (
                <Choice
                  key={option}
                  label={option}
                  selected={answers[q.id] === option}
                  disabled={busy}
                  onPress={() => {
                    if (!pendingRef.current) select(q.id, option);
                  }}
                  grid={q.layout === 'grid'}
                />
              ));
              return (
                <View key={q.id} style={layout.section}>
                  <Typography variant="question" accessibilityRole="header">
                    {q.label}
                  </Typography>
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel={q.label}
                  >
                    {q.layout === 'grid'
                      ? rows(choices, columns).map((row, i) => (
                          <View key={i} style={s.grid}>
                            {row}
                          </View>
                        ))
                      : choices}
                  </View>
                </View>
              );
            })}
            {!complete && (
              <Typography variant="small" style={{ color: t.color.muted }}>
                Choose an answer for each question to continue.
              </Typography>
            )}
            {error && <Notice message={error} />}
          </>
        )}
      </Screen>
      <ConfirmDialog
        visible={!!leaveAction && !discard}
        title="Leave this check-in?"
        message="Your answers will be discarded. You can start this check-in again from Home."
        cancelLabel="Keep answering"
        confirmLabel="Discard answers"
        onCancel={() => setLeaveAction(undefined)}
        onConfirm={() => setDiscard(true)}
      />
    </>
  );
}
const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -t.space.md,
  },
  actions: { flexDirection: 'row', gap: t.space.sm },
  grid: { flexDirection: 'row', gap: t.space.sm, marginBottom: t.space.sm },
});
