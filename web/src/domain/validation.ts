import { Answers, AppError, Questionnaire, Question } from './models';
export function stepComplete(questions: Question[], answers: Answers): boolean {
  return (
    questions.length > 0 &&
    questions.every((q) => q.options.includes(answers[q.id] ?? ''))
  );
}
export function validateSubmission(
  questionnaire: Questionnaire,
  answers: Answers,
): void {
  if (
    !questionnaire.steps.length ||
    !questionnaire.steps.every((s) => stepComplete(s, answers))
  ) {
    throw new AppError(
      'validation',
      'Answer every question before submitting.',
    );
  }
}
