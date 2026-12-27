import { errorMessage } from '@/shared/lib/error-messages';
import { ErrorToast } from '@/shared/ui/error-toast';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { useResendVerification } from '../hooks/account';
import { texts } from '@/shared/content/texts';

/** Resends the verification link to an address that is already known. */
export function ResendVerificationButton({ email }: { email: string }) {
  const resend = useResendVerification();

  if (resend.isSuccess) {
    return (
      <StatusMessage tone="success" focus>
        {texts.verification.resendSuccess}
      </StatusMessage>
    );
  }

  return (
    <div className="grid gap-3">
      {resend.error && <ErrorToast error={resend.error} message={errorMessage(resend.error)} />}
      <SubmitButton
        type="button"
        variant="outline"
        pending={resend.isPending}
        pendingLabel={texts.common.sending}
        onClick={() => resend.mutate({ email })}
      >
        {texts.verification.resendButton}
      </SubmitButton>
    </div>
  );
}
