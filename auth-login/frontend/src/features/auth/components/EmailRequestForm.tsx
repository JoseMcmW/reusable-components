import type { UseMutationResult } from '@tanstack/react-query';
import type { EmailOnlyInput } from '@auth-login/contract';
import { FormField } from '@/shared/ui/form-field';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { useContractForm } from '../hooks/useContractForm';
import { emailOnlySchema } from '../schemas';
import { FormError } from './FormError';

interface Props {
  request: UseMutationResult<void, Error, EmailOnlyInput>;
  submitLabel: string;
  successMessage: string;
}

/** Asks for an address to send a link to. The answer never reveals whether the account exists. */
export function EmailRequestForm({ request, submitLabel, successMessage }: Props) {
  const { register, handleSubmit, formState, showFieldErrors } = useContractForm(emailOnlySchema, { email: '' });

  if (request.isSuccess) {
    return (
      <StatusMessage tone="success" focus>
        {successMessage}
      </StatusMessage>
    );
  }

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={handleSubmit((values) => request.mutate(values, { onError: showFieldErrors }))}
    >
      <FormError error={request.error} />
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="vos@ejemplo.com"
        error={formState.errors.email?.message}
        {...register('email')}
      />
      <SubmitButton pending={request.isPending} pendingLabel="Enviando…">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
