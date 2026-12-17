import { isApiError } from '@/shared/lib/api-error';
import { errorMessage } from '@/shared/lib/error-messages';
import { StatusMessage } from '@/shared/ui/status-message';
import { invalidFieldMessages } from '../schemas';

/** General error of a form. It takes the focus unless a field already did. */
export function FormError({ error }: { error: Error | null }) {
  if (!error) return null;

  const hasFieldError = isApiError(error) && error.details.some(({ path }) => path in invalidFieldMessages);

  return (
    <StatusMessage
      tone="error"
      focus={!hasFieldError}
      toast={hasFieldError ? undefined : errorMessage(error)}
      toastKey={error}
    >
      {errorMessage(error)}
    </StatusMessage>
  );
}
