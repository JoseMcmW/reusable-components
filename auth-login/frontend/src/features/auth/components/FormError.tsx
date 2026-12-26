import { isApiError } from '@/shared/lib/api-error';
import { errorMessage } from '@/shared/lib/error-messages';
import { ErrorToast } from '@/shared/ui/error-toast';
import { StatusMessage } from '@/shared/ui/status-message';
import { invalidFieldMessages } from '../schemas';

/**
 * General error of a form: a toast. One that names a field is shown only next to that field. Not having verified the
 * email stays in the page, because the next step (sending the link again) is right below it.
 */
export function FormError({ error }: { error: Error | null }) {
  if (!error) return null;

  if (isApiError(error, 'EMAIL_NOT_VERIFIED')) {
    return (
      <StatusMessage tone="error" focus>
        {errorMessage(error)}
      </StatusMessage>
    );
  }

  const hasFieldError = isApiError(error) && error.details.some(({ path }) => path in invalidFieldMessages);

  return hasFieldError ? null : <ErrorToast error={error} message={errorMessage(error)} />;
}
