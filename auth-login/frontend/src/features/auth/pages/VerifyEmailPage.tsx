import { Link, useSearchParams } from 'react-router';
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
import { resendSuccessMessage } from '../lib/messages';
import { verifyEmailSchema } from '../schemas';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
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
            Tu email quedó verificado. Ya podés iniciar sesión.
          </StatusMessage>
          <LoginLink>Iniciar sesión</LoginLink>
        </>
      );
    }
    return (
      <>
        {wrongPassword ? <WrongPassword /> : <FormError error={error} />}
        <form
          noValidate
          className="grid gap-4"
          onSubmit={handleSubmit((values) => verification.mutate(values, { onError: showFieldErrors }))}
        >
          <FormField
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            hint="La que elegiste al crear la cuenta."
            error={formState.errors.password?.message}
            {...register('password')}
          />
          <SubmitButton pending={verification.isPending} pendingLabel="Verificando…">
            Verificar email
          </SubmitButton>
        </form>
        <LoginLink />
      </>
    );
  }

  return (
    <>
      <PageHeading title="Verificar email" />
      {content()}
    </>
  );
}

function WrongPassword() {
  return (
    <>
      <StatusMessage tone="error" focus>
        La contraseña no coincide con la de esta cuenta.
      </StatusMessage>
      <p className="text-sm text-muted-foreground">
        Si no la reconocés, redefinila: al guardar la nueva, tu email también queda verificado.
      </p>
      <Link className="text-link justify-self-start" to={paths.forgotPassword}>
        Recuperar contraseña
      </Link>
    </>
  );
}

function InvalidLink() {
  const resend = useResendVerification();

  return (
    <>
      <StatusMessage tone="error">El enlace no es válido o ya venció. Pedí uno nuevo.</StatusMessage>
      <EmailRequestForm request={resend} submitLabel="Reenviar enlace" successMessage={resendSuccessMessage} />
      <LoginLink />
    </>
  );
}
