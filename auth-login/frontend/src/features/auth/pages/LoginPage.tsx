import { useId } from 'react';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { errorMessage } from '@/shared/lib/error-messages';
import { showErrorToast } from '@/shared/lib/toast';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { GoogleSignIn } from '../components/GoogleSignIn';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import { useLogin } from '../hooks/session';
import { useContractForm } from '../hooks/useContractForm';
import { oauthErrorMessage } from '../lib/oauth-errors';
import { safeReturnTo } from '../lib/return-to';
import { loginSchema } from '../schemas';
import { texts } from '@/shared/content/texts';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const login = useLogin();
  const { register, handleSubmit, formState, getValues, clearErrors, showFieldErrors, rejectPassword } = useContractForm(loginSchema, {
    email: '',
    password: '',
  });

  const passwordId = useId();

  const oauthError = login.isIdle ? oauthErrorMessage(searchParams.get('error')) : undefined;
  const unverifiedEmail = isApiError(login.error, 'EMAIL_NOT_VERIFIED') ? login.variables?.email : undefined;

  // The API does not say which of the two is wrong, so both are marked and the message stays generic
  const rejected = formState.errors.password?.type === 'rejected';

  function onError(error: Error, sent: { email: string; password: string }) {
    if (!isApiError(error, 'INVALID_CREDENTIALS')) return showFieldErrors(error);
    // Fields edited while waiting are a new attempt: the rejection is told, but not about them
    const now = getValues();
    if (now.email === sent.email && now.password === sent.password) rejectPassword(errorMessage(error));
    else showErrorToast(errorMessage(error));
  }

  return (
    <>
      <PageHeading title={texts.login.title} description={texts.login.description} />
      {oauthError && <StatusMessage tone="error">{oauthError}</StatusMessage>}
      {!isApiError(login.error, 'INVALID_CREDENTIALS') && <FormError error={login.error} />}
      {unverifiedEmail && <ResendVerificationButton key={unverifiedEmail} email={unverifiedEmail} />}
      <GoogleSignIn returnTo={safeReturnTo(searchParams.get('returnTo'))} />
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) => {
          const sent = getValues();
          login.mutate(values, { onError: (error) => onError(error, sent) });
        })}
      >
        <FormField
          label={texts.fields.email}
          type="email"
          autoComplete="username"
          placeholder={texts.fields.emailPlaceholder}
          error={formState.errors.email?.message}
          // The message under the password is about both fields
          {...(rejected && { 'aria-invalid': true, 'aria-describedby': `${passwordId}-error` })}
          // Changing the email is a new attempt: the rejection of the password no longer applies
          {...register('email', { onChange: () => rejected && clearErrors('password') })}
        />
        <FormField
          id={passwordId}
          label={texts.fields.password}
          type="password"
          autoComplete="current-password"
          error={formState.errors.password?.message}
          {...register('password')}
        />
        <div className="flex flex-wrap justify-between gap-2">
          <Link className="text-link" to={paths.forgotPassword}>
            {texts.login.forgotPassword}
          </Link>
          <Link className="text-link" to={paths.register}>
            {texts.login.createAccount}
          </Link>
        </div>
        <SubmitButton pending={login.isPending} pendingLabel={texts.login.submitting}>
          {texts.login.submit}
        </SubmitButton>
      </form>
    </>
  );
}
