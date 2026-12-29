import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { ErrorToast } from '@/shared/ui/error-toast';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { useConfirmEmailChange } from '../hooks/account';
import { useContractForm } from '../hooks/useContractForm';
import { useLinkToken } from '../hooks/useLinkToken';
import { confirmEmailChangeSchema } from '../schemas';
import { texts } from '@/shared/content/texts';

/**
 * The link of the email points here and only the form sends the token: a mail scanner that opens the link
 * cannot confirm the change. Public: it works with or without a session in this browser, and asks for the
 * password of the account that requested the change.
 */
export function ConfirmEmailChangePage() {
  const token = useLinkToken();
  const confirmation = useConfirmEmailChange();
  const { register, handleSubmit, formState, showFieldErrors, rejectPassword, untold } = useContractForm(
    confirmEmailChangeSchema,
    { token, password: '' },
  );

  const { error } = confirmation;
  const copy = texts.confirmEmailChange;
  const wrongPassword = isApiError(error, 'INVALID_CREDENTIALS');
  // A token has no field in which to show its error
  const isBadLink =
    token === '' ||
    !!formState.errors.token ||
    isApiError(error, 'INVALID_OR_EXPIRED_TOKEN') ||
    (isApiError(error, 'VALIDATION_ERROR') && !error.details.some(({ path }) => path === 'password'));

  function onError(error: Error) {
    if (isApiError(error, 'INVALID_CREDENTIALS')) rejectPassword(error, texts.verification.wrongPassword);
    else showFieldErrors(error);
  }

  function content() {
    if (confirmation.isSuccess || isBadLink) {
      return (
        <>
          <StatusMessage tone={isBadLink ? 'error' : 'success'} focus>
            {isBadLink ? copy.invalidLink : copy.success}
          </StatusMessage>
          <Link className="text-link justify-self-start" to={paths.home}>
            {texts.links.goHome}
          </Link>
        </>
      );
    }
    return (
      <>
        {!wrongPassword && <FormError error={error} />}
        {untold && <ErrorToast {...untold} />}
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => confirmation.mutate(values, { onError }))}>
          <FormField
            label={texts.fields.password}
            type="password"
            autoComplete="current-password"
            hint={copy.passwordHint}
            error={formState.errors.password?.message}
            {...register('password')}
          />
          {wrongPassword && (
            <div className="grid gap-1">
              <p className="text-sm text-muted-foreground">{copy.wrongPasswordHelp}</p>
              <Link className="text-link justify-self-start" to={paths.forgotPassword}>
                {texts.verification.recoverPassword}
              </Link>
            </div>
          )}
          <SubmitButton pending={confirmation.isPending} pendingLabel={copy.submitting}>
            {copy.submit}
          </SubmitButton>
        </form>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title={confirmation.isSuccess ? copy.successTitle : copy.title}
        description={confirmation.isSuccess || isBadLink ? undefined : copy.description}
      />
      {content()}
    </>
  );
}
