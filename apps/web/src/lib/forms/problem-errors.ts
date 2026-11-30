import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { ProblemError } from '../api/problem';
import { feedbackMessages } from '../messages';

export function applyProblemToForm<T extends FieldValues>(
  error: unknown, setError: UseFormSetError<T>, knownFields: ReadonlySet<Path<T>>,
): boolean {
  if (!(error instanceof ProblemError) || !error.problem.errors?.length) return false;
  for (const field of error.problem.errors) {
    const known = [...knownFields].find((path) => path === field.path);
    const message = field.code === 'UNKNOWN_FIELD' ? feedbackMessages.unexpectedField : feedbackMessages.invalidField;
    setError(known ?? 'root.server', { type: 'server', message });
  }
  return true;
}
