import { PageHeading } from '@/shared/ui/page-heading';
import { EmailRequestForm } from '../components/EmailRequestForm';
import { LoginLink } from '../components/LoginLink';
import { useForgotPassword } from '../hooks/account';
import { texts } from '@/shared/content/texts';

export function ForgotPasswordPage() {
  const request = useForgotPassword();

  return (
    <>
      <PageHeading title={texts.recovery.title} description={texts.recovery.description} />
      <EmailRequestForm
        request={request}
        submitLabel={texts.recovery.submit}
        successMessage={texts.recovery.success}
      />
      <LoginLink />
    </>
  );
}
