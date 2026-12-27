import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { isApiError } from '@/shared/lib/api-error';
import { showErrorToast } from '@/shared/lib/toast';
import { invalidFieldMessages, validationMessage } from '../schemas';

/** React Hook Form validated by a schema of the contract, also able to show the rejections of the API. */
export function useContractForm<Input extends FieldValues, Output>(
  schema: z.ZodType<Output, Input>,
  defaultValues: DefaultValues<Input>,
) {
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema, { error: validationMessage, reportInput: true }),
    defaultValues,
  });

  function showFieldErrors(error: unknown) {
    if (!isApiError(error, 'VALIDATION_ERROR')) return;
    let shouldFocus = true;
    for (const [field, message] of Object.entries(invalidFieldMessages)) {
      if (!error.details.some(({ path }) => path === field)) continue;
      form.setError(field as Path<Input>, { type: 'server', message }, { shouldFocus });
      shouldFocus = false;
    }
  }

  const [untold, setUntold] = useState<{ error: Error; message: string }>();

  /**
   * The API turned the password down: says it under that field and as a toast. Fields edited while waiting are a new
   * attempt, so nothing marks them: the rejection is then returned as `untold`, for a toast that waits to be closed.
   */
  function rejectPassword(error: Error, message: string, sent: Input) {
    const now = form.getValues();
    if (Object.entries(sent).some(([field, value]) => now[field as keyof Input] !== value)) {
      setUntold({ error, message });
      return;
    }
    form.setError('password' as Path<Input>, { type: 'rejected', message }, { shouldFocus: true });
    showErrorToast(message);
  }

  return { ...form, showFieldErrors, rejectPassword, untold };
}
