import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { LoginLink } from '../components/LoginLink';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import { useRegister } from '../hooks/account';
import { useContractForm } from '../hooks/useContractForm';
import { passwordHint, registerSchema } from '../schemas';

export function RegisterPage() {
  const registration = useRegister();
  const { register, handleSubmit, formState, showFieldErrors } = useContractForm(registerSchema, {
    email: '',
    password: '',
  });

  if (registration.isSuccess) {
    const { email } = registration.variables;
    return (
      <>
        <PageHeading title="Revisá tu email" />
        <StatusMessage tone="success" focus>
          Te enviamos un mensaje a {email} con los pasos para continuar.
        </StatusMessage>
        <ResendVerificationButton email={email} />
        <LoginLink />
      </>
    );
  }

  return (
    <>
      <PageHeading title="Crear cuenta" description="Registrate con tu email." />
      <FormError error={registration.error} />
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) => registration.mutate(values, { onError: showFieldErrors }))}
      >
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="vos@ejemplo.com"
          error={formState.errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          hint={passwordHint}
          error={formState.errors.password?.message}
          {...register('password')}
        />
        <SubmitButton pending={registration.isPending} pendingLabel="Creando cuenta…">
          Crear cuenta
        </SubmitButton>
      </form>
      <LoginLink>Ya tengo cuenta</LoginLink>
    </>
  );
}
