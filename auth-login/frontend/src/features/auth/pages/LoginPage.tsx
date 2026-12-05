import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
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

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const login = useLogin();
  const { register, handleSubmit, formState, showFieldErrors } = useContractForm(loginSchema, {
    email: '',
    password: '',
  });

  const oauthError = login.isIdle ? oauthErrorMessage(searchParams.get('error')) : undefined;
  const unverifiedEmail = isApiError(login.error, 'EMAIL_NOT_VERIFIED') ? login.variables?.email : undefined;

  return (
    <>
      <PageHeading title="Iniciar sesión" description="Entrá con tu cuenta." />
      {oauthError && <StatusMessage tone="error">{oauthError}</StatusMessage>}
      <FormError error={login.error} />
      {unverifiedEmail && <ResendVerificationButton key={unverifiedEmail} email={unverifiedEmail} />}
      <GoogleSignIn returnTo={safeReturnTo(searchParams.get('returnTo'))} />
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) => login.mutate(values, { onError: showFieldErrors }))}
      >
        <FormField
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="vos@ejemplo.com"
          error={formState.errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          error={formState.errors.password?.message}
          {...register('password')}
        />
        <div className="flex flex-wrap justify-between gap-2">
          <Link className="text-link" to={paths.forgotPassword}>
            ¿Olvidaste tu contraseña?
          </Link>
          <Link className="text-link" to={paths.register}>
            Crear cuenta
          </Link>
        </div>
        <SubmitButton pending={login.isPending} pendingLabel="Entrando…">
          Entrar
        </SubmitButton>
      </form>
    </>
  );
}
