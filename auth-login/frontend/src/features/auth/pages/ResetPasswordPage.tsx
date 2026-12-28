import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { ErrorToast } from '@/shared/ui/error-toast';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { LoginLink } from '../components/LoginLink';
import { useResetPassword } from '../hooks/account';
import { useContractForm } from '../hooks/useContractForm';
import { useLinkToken } from '../hooks/useLinkToken';
import { meetsPasswordRule, passwordHint, resetPasswordSchema } from '../schemas';
import { texts } from '@/shared/content/texts';

export function ResetPasswordPage() {
  const token = useLinkToken();
  const reset = useResetPassword();
  const { register, handleSubmit, formState, showFieldErrors, untold } = useContractForm(resetPasswordSchema, {
    token,
    password: '',
  });

  // A token rejected by the schema has no field in which to show the error
  const isBadLink = token === '' || isApiError(reset.error, 'INVALID_OR_EXPIRED_TOKEN') || !!formState.errors.token;

  if (isBadLink) {
    return (
      <>
        <PageHeading title={texts.reset.title} />
        <StatusMessage tone="error" focus>
          {texts.reset.invalidLink}
        </StatusMessage>
        <Link className="text-link justify-self-start" to={paths.forgotPassword}>
          {texts.reset.requestNewLink}
        </Link>
        <LoginLink />
      </>
    );
  }

  if (reset.isSuccess) {
    return (
      <>
        <PageHeading title={texts.reset.doneTitle} />
        <StatusMessage tone="success" focus>
          {texts.reset.done}
        </StatusMessage>
        <LoginLink>{texts.links.signIn}</LoginLink>
      </>
    );
  }

  return (
    <>
      <PageHeading title={texts.reset.title} description={texts.reset.description} />
      <FormError error={reset.error} />
      {untold && <ErrorToast {...untold} />}
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) => reset.mutate(values, { onError: showFieldErrors }))}
      >
        <FormField
          label={texts.fields.newPassword}
          type="password"
          autoComplete="new-password"
          hint={passwordHint}
          meets={meetsPasswordRule}
          error={formState.errors.password?.message}
          {...register('password')}
        />
        <SubmitButton pending={reset.isPending} pendingLabel={texts.reset.submitting}>
          {texts.reset.submit}
        </SubmitButton>
      </form>
      <LoginLink />
    </>
  );
}
