import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { isApiError } from '@/shared/lib/api-error';
import { errorMessage } from '@/shared/lib/error-messages';
import { dismissToast, showErrorToast } from '@/shared/lib/toast';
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

  // What the person sent: a field that differs from it was edited while the answer was on its way
  const sent = useRef<Input>(undefined);
  const edited = (field: string) => sent.current?.[field] !== form.getValues()[field as keyof Input];
  const [untold, setUntold] = useState<{ error: Error; message: string }>();

  function dropPreviousNotice() {
    dismissToast();
    setUntold(undefined);
  }

  /**
   * Like the one of React Hook Form, keeping what was sent. Any new attempt, also one the browser stops, drops the
   * toast of the previous one.
   */
  const handleSubmit = (onValid: (values: Output) => void) =>
    form.handleSubmit((values) => {
      dropPreviousNotice();
      sent.current = form.getValues();
      onValid(values);
    }, dropPreviousNotice);

  /**
   * Marks the fields the API rejected. An edited one is not marked, since it holds a new attempt. If that leaves no
   * field marked, the rejection is returned as `untold`, for a toast that waits to be closed.
   */
  function showFieldErrors(error: Error) {
    if (!isApiError(error, 'VALIDATION_ERROR')) return;
    const rejected = Object.entries(invalidFieldMessages).filter(([field]) => error.details.some(({ path }) => path === field));
    const current = rejected.filter(([field]) => !edited(field));
    current.forEach(([field, message], index) =>
      form.setError(field as Path<Input>, { type: 'server', message }, { shouldFocus: index === 0 }),
    );
    if (rejected.length && !current.length) setUntold({ error, message: errorMessage(error) });
  }

  /** The API turned the password down: says it under that field and as a toast. Edited fields count as above. */
  function rejectPassword(error: Error, message: string) {
    if (Object.keys(sent.current ?? {}).some(edited)) {
      setUntold({ error, message });
      return;
    }
    form.setError('password' as Path<Input>, { type: 'rejected', message }, { shouldFocus: true });
    showErrorToast(message);
  }

  return { ...form, handleSubmit, showFieldErrors, rejectPassword, untold };
}
