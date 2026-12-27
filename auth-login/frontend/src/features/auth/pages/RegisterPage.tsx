import { ErrorToast } from '@/shared/ui/error-toast';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { LoginLink } from '../components/LoginLink';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import { useRegister } from '../hooks/account';
import { useContractForm } from '../hooks/useContractForm';
import { meetsPasswordRule, passwordHint, registerSchema } from '../schemas';
import { texts } from '@/shared/content/texts';

export function RegisterPage() {
  const registration = useRegister();
  const { register, handleSubmit, formState, showFieldErrors, untold } = useContractForm(registerSchema, {
    email: '',
    password: '',
  });

  if (registration.isSuccess) {
    const { email } = registration.variables;
    return (
      <>
        <PageHeading title={texts.register.sentTitle} />
        <StatusMessage tone="success" focus>
          {texts.register.sent(email)}
        </StatusMessage>
        <ResendVerificationButton email={email} />
        <LoginLink />
      </>
    );
  }

  return (
    <>
      <PageHeading title={texts.register.title} description={texts.register.description} />
      <FormError error={registration.error} />
      {untold && <ErrorToast {...untold} />}
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) => registration.mutate(values, { onError: showFieldErrors }))}
      >
        <FormField
          label={texts.fields.email}
          type="email"
          autoComplete="email"
          placeholder={texts.fields.emailPlaceholder}
          error={formState.errors.email?.message}
          {...register('email')}
        />
        <FormField
          label={texts.fields.password}
          type="password"
          autoComplete="new-password"
          hint={passwordHint}
          meets={meetsPasswordRule}
          error={formState.errors.password?.message}
          {...register('password')}
        />
        <SubmitButton pending={registration.isPending} pendingLabel={texts.register.submitting}>
          {texts.register.submit}
        </SubmitButton>
      </form>
      <LoginLink>{texts.register.haveAccount}</LoginLink>
    </>
  );
}
