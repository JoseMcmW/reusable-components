import { errorMessage } from '@/shared/lib/error-messages';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { useResendVerification } from '../hooks/account';
import { resendSuccessMessage } from '../lib/messages';

/** Resends the verification link to an address that is already known. */
export function ResendVerificationButton({ email }: { email: string }) {
  const resend = useResendVerification();

  if (resend.isSuccess) {
    return (
      <StatusMessage tone="success" focus>
        {resendSuccessMessage}
      </StatusMessage>
    );
  }

  return (
    <div className="grid gap-3">
      {resend.error && (
        <StatusMessage tone="error" focus>
          {errorMessage(resend.error)}
        </StatusMessage>
      )}
      <SubmitButton
        type="button"
        variant="outline"
        pending={resend.isPending}
        pendingLabel="Enviando…"
        onClick={() => resend.mutate({ email })}
      >
        Reenviar enlace de verificación
      </SubmitButton>
    </div>
  );
}
