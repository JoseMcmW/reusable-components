import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { isApiError } from '@/shared/lib/api-error';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { FormError } from '../components/FormError';
import { useConfirmEmailChange } from '../hooks/account';
import { useLinkToken } from '../hooks/useLinkToken';
import { texts } from '@/shared/content/texts';

/**
 * The link of the email points here and only a button sends the token: a mail scanner that opens the
 * link cannot confirm the change. Public: it works with or without a session in this browser.
 */
export function ConfirmEmailChangePage() {
  const token = useLinkToken();
  const confirmation = useConfirmEmailChange();
  const { error } = confirmation;
  const copy = texts.confirmEmailChange;
  const isBadLink = token === '' || isApiError(error, 'INVALID_OR_EXPIRED_TOKEN') || isApiError(error, 'VALIDATION_ERROR');

  function content() {
    if (confirmation.isSuccess || isBadLink) {
      return (
        <>
          <StatusMessage tone={isBadLink ? 'error' : 'success'} focus>
            {isBadLink ? copy.invalidLink : copy.success}
          </StatusMessage>
          <Link className="text-link justify-self-start" to={paths.home}>
            {texts.links.goHome}
          </Link>
        </>
      );
    }
    return (
      <>
        <FormError error={error} />
        <SubmitButton
          type="button"
          pending={confirmation.isPending}
          pendingLabel={copy.submitting}
          onClick={() => confirmation.mutate({ token })}
        >
          {copy.submit}
        </SubmitButton>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title={confirmation.isSuccess ? copy.successTitle : copy.title}
        description={confirmation.isSuccess || isBadLink ? undefined : copy.description}
      />
      {content()}
    </>
  );
}
