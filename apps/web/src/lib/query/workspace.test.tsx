import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import { createQueryClient } from './query-client';
import { queryKeys } from './query-keys';
import { applyProblemToForm } from '../forms/problem-errors';
import { ProblemError } from '../api/problem';

describe('workspace query and form boundary', () => {
  it('isolates per-request caches while retaining canonical keys', () => {
    const first = createQueryClient(); const second = createQueryClient();
    first.setQueryData(queryKeys.health, { status: 'ok' });
    expect(second.getQueryData(queryKeys.health)).toBeUndefined();
    expect(first).not.toBe(second);
  });
  it('maps known paths to fields, unknown paths to root, and retains input', () => {
    const { result } = renderHook(() => {
      const form = useForm({ defaultValues: { reason: 'Keep this input' } });
      void form.formState.errors;
      return form;
    });
    const error = new ProblemError({ type: 'about:blank', title: 'Invalid input', status: 400,
      code: 'INVALID_INPUT', correlationId: 'form-test', errors: [
        { path: 'reason', code: 'INVALID_INPUT', message: 'Invalid value.' },
        { path: 'unknown', code: 'UNKNOWN_FIELD', message: 'Unexpected field.' },
      ] });
    act(() => { applyProblemToForm(error, result.current.setError, new Set(['reason'])); });
    expect(result.current.getFieldState('reason').error?.type).toBe('server');
    expect(result.current.getValues('reason')).toBe('Keep this input');
    expect(result.current.formState.errors.root?.server).toBeDefined();
  });
  it('does not map arbitrary errors into fields', () => {
    const setError = vi.fn();
    expect(applyProblemToForm(new Error('private detail'), setError, new Set<string>())).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
