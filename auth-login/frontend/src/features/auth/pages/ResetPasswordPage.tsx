import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { LoginLink } from '../components/LoginLink';
import { useResetPassword } from '../hooks/account';
import { useContractForm } from '../hooks/useContractForm';
import { passwordHint, resetPasswordSchema } from '../schemas';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const reset = useResetPassword();
  const { register, handleSubmit, formState, showFieldErrors } = useContractForm(resetPasswordSchema, {
    token,
    password: '',
  });

  // A token rejected by the schema has no field in which to show the error
  const isBadLink = token === '' || isApiError(reset.error, 'INVALID_OR_EXPIRED_TOKEN') || !!formState.errors.token;

  if (isBadLink) {
    return (
      <>
        <PageHeading title="Nueva contraseña" />
        <StatusMessage tone="error" focus>
          El enlace no es válido o ya venció.
        </StatusMessage>
        <Link className="text-link justify-self-start" to={paths.forgotPassword}>
          Pedir un enlace nuevo
        </Link>
        <LoginLink />
      </>
    );
  }

  if (reset.isSuccess) {
    return (
      <>
        <PageHeading title="Contraseña actualizada" />
        <StatusMessage tone="success" focus>
          Cerramos tus sesiones activas. Entrá con la contraseña nueva.
        </StatusMessage>
        <LoginLink>Iniciar sesión</LoginLink>
      </>
    );
  }

  return (
    <>
      <PageHeading title="Nueva contraseña" description="Elegí la contraseña con la que vas a entrar." />
      <FormError error={reset.error} />
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) => reset.mutate(values, { onError: showFieldErrors }))}
      >
        <FormField
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          hint={passwordHint}
          error={formState.errors.password?.message}
          {...register('password')}
        />
        <SubmitButton pending={reset.isPending} pendingLabel="Guardando…">
          Guardar contraseña
        </SubmitButton>
      </form>
      <LoginLink />
    </>
  );
}
