import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { ErrorToast } from '@/shared/ui/error-toast';
import { FormField } from '@/shared/ui/form-field';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { useChangeEmail } from '../hooks/account';
import { useMe } from '../hooks/session';
import { useContractForm } from '../hooks/useContractForm';
import { changeEmailSchema } from '../schemas';
import { texts } from '@/shared/content/texts';

/** Asks for a link to confirm a new address; nothing changes until that link is used. */
export function ChangeEmailPage() {
  const { data: user } = useMe();
  const change = useChangeEmail();
  const { register, handleSubmit, formState, showFieldErrors, rejectPassword, untold } = useContractForm(changeEmailSchema, {
    newEmail: '',
    password: '',
  });

  if (!user) return null;

  const copy = texts.changeEmail;
  const { error } = change;
  const wrongPassword = isApiError(error, 'INVALID_CREDENTIALS');

  function onError(error: Error) {
    if (isApiError(error, 'INVALID_CREDENTIALS')) rejectPassword(error, copy.wrongPassword);
    else showFieldErrors(error);
  }

  function content() {
    // Created with Google: the server refuses the change until the account has a password
    if (!user?.hasPassword) {
      return (
        <>
          <p className="text-sm text-muted-foreground">{copy.noPassword}</p>
          <Link className="text-link justify-self-start" to={paths.forgotPassword}>
            {copy.createPassword}
          </Link>
        </>
      );
    }
    if (change.isSuccess) {
      return (
        <StatusMessage tone="success" focus>
          {copy.sent}
        </StatusMessage>
      );
    }
    return (
      <>
        {!wrongPassword && <FormError error={error} />}
        {untold && <ErrorToast {...untold} />}
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => change.mutate(values, { onError }))}>
          <FormField
            label={copy.newEmail}
            type="email"
            autoComplete="off"
            placeholder={texts.fields.emailPlaceholder}
            error={formState.errors.newEmail?.message}
            {...register('newEmail')}
          />
          <FormField
            label={texts.fields.password}
            type="password"
            autoComplete="current-password"
            hint={copy.passwordHint}
            error={formState.errors.password?.message}
            {...register('password')}
          />
          <SubmitButton pending={change.isPending} pendingLabel={texts.common.sending}>
            {copy.submit}
          </SubmitButton>
        </form>
      </>
    );
  }

  return (
    <>
      <PageHeading title={copy.title} description={copy.description(user.email)} />
      {content()}
      <Link className="text-link justify-self-start" to={paths.home}>
        {texts.links.goHome}
      </Link>
    </>
  );
}
