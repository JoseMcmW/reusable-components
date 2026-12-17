import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { EmailRequestForm } from '../components/EmailRequestForm';
import { FormError } from '../components/FormError';
import { LoginLink } from '../components/LoginLink';
import { useResendVerification, useVerifyEmail } from '../hooks/account';
import { useContractForm } from '../hooks/useContractForm';
import { useLinkToken } from '../hooks/useLinkToken';
import { verifyEmailSchema } from '../schemas';
import { texts } from '@/shared/content/texts';

export function VerifyEmailPage() {
  const token = useLinkToken();
  const verification = useVerifyEmail();
  const { register, handleSubmit, formState, showFieldErrors } = useContractForm(verifyEmailSchema, {
    token,
    password: '',
  });

  const { error } = verification;
  const wrongPassword = isApiError(error, 'INVALID_CREDENTIALS');
  // A token has no field in which to show its error
  const isBadLink =
    token === '' ||
    !!formState.errors.token ||
    isApiError(error, 'INVALID_OR_EXPIRED_TOKEN') ||
    (isApiError(error, 'VALIDATION_ERROR') && !error.details.some(({ path }) => path === 'password'));

  function content() {
    if (isBadLink) return <InvalidLink />;
    if (verification.isSuccess) {
      return (
        <>
          <StatusMessage tone="success" focus>
            {texts.verification.success}
          </StatusMessage>
          <LoginLink>{texts.links.signIn}</LoginLink>
        </>
      );
    }
    return (
      <>
        {wrongPassword ? <WrongPassword error={error} /> : <FormError error={error} />}
        <form
          noValidate
          className="grid gap-4"
          onSubmit={handleSubmit((values) => verification.mutate(values, { onError: showFieldErrors }))}
        >
          <FormField
            label={texts.fields.password}
            type="password"
            autoComplete="current-password"
            hint={texts.verification.passwordHint}
            error={formState.errors.password?.message}
            {...register('password')}
          />
          <SubmitButton pending={verification.isPending} pendingLabel={texts.verification.submitting}>
            {texts.verification.submit}
          </SubmitButton>
        </form>
        <LoginLink />
      </>
    );
  }

  return (
    <>
      <PageHeading title={texts.verification.title} />
      {content()}
    </>
  );
}

function WrongPassword({ error }: { error: Error | null }) {
  return (
    <>
      <StatusMessage tone="error" focus toast={texts.verification.wrongPassword} toastKey={error}>
        {texts.verification.wrongPassword}
      </StatusMessage>
      <p className="text-sm text-muted-foreground">
        {texts.verification.wrongPasswordHelp}
      </p>
      <Link className="text-link justify-self-start" to={paths.forgotPassword}>
        {texts.verification.recoverPassword}
      </Link>
    </>
  );
}

function InvalidLink() {
  const resend = useResendVerification();

  return (
    <>
      <StatusMessage tone="error">{texts.verification.invalidLink}</StatusMessage>
      <EmailRequestForm request={resend} submitLabel={texts.verification.requestLink} successMessage={texts.verification.resendSuccess} />
      <LoginLink />
    </>
  );
}
