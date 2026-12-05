import { PageHeading } from '@/shared/ui/page-heading';
import { EmailRequestForm } from '../components/EmailRequestForm';
import { LoginLink } from '../components/LoginLink';
import { useForgotPassword } from '../hooks/account';

export function ForgotPasswordPage() {
  const request = useForgotPassword();

  return (
    <>
      <PageHeading title="Recuperar contraseña" description="Te enviamos un enlace para elegir una nueva." />
      <EmailRequestForm
        request={request}
        submitLabel="Enviar enlace"
        successMessage="Si hay una cuenta con ese email, te enviamos un enlace para restablecer la contraseña."
      />
      <LoginLink />
    </>
  );
}
