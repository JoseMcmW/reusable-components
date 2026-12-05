import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { isApiError } from '@/shared/lib/api-error';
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

  return { ...form, showFieldErrors };
}
