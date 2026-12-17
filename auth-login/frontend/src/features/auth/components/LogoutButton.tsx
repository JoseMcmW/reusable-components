import type { ComponentProps } from 'react';
import { texts } from '@/shared/content/texts';
import { errorMessage } from '@/shared/lib/error-messages';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';
import { useLogout } from '../hooks/session';

type Props = Pick<ComponentProps<typeof SubmitButton>, 'variant' | 'size' | 'className'>;

/** Ends the session. Put it wherever the application wants: a header, a menu, a settings page. */
export function LogoutButton(props: Props) {
  const logout = useLogout();

  return (
    <>
      {logout.error && (
        <StatusMessage tone="error" focus toast={errorMessage(logout.error)} toastKey={logout.error}>
          {errorMessage(logout.error)}
        </StatusMessage>
      )}
      <SubmitButton
        {...props}
        type="button"
        pending={logout.isPending}
        pendingLabel={texts.session.loggingOut}
        onClick={() => logout.mutate()}
      >
        {texts.session.logout}
      </SubmitButton>
    </>
  );
}
