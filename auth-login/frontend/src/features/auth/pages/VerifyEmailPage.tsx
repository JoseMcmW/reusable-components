import { useSearchParams } from 'react-router';
import { isApiError } from '@/shared/lib/api-error';
import { errorMessage } from '@/shared/lib/error-messages';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { EmailRequestForm } from '../components/EmailRequestForm';
import { LoginLink } from '../components/LoginLink';
import { useResendVerification, useVerifyEmail } from '../hooks/account';
import { resendSuccessMessage } from '../lib/messages';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const verification = useVerifyEmail(token);

  const isBadLink =
    token === '' ||
    isApiError(verification.error, 'INVALID_OR_EXPIRED_TOKEN') ||
    isApiError(verification.error, 'VALIDATION_ERROR');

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
    if (verification.isFetching) return <LoadingState label="Verificando tu email…" />;
    return (
      <>
        <StatusMessage tone="error">{errorMessage(verification.error)}</StatusMessage>
        <Button onClick={() => void verification.refetch()}>Reintentar</Button>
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
