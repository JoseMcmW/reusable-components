import type { ReactNode } from 'react';
import { useMe, type PublicUser } from '@/features/auth';
import { errorMessage } from '@/shared/lib/error-messages';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { StatusMessage } from '@/shared/ui/status-message';
import { texts } from '@/shared/content/texts';

/** Waits until the session is known and offers a retry when it cannot be checked. */
export function SessionGate({ children }: { children: (user: PublicUser | null) => ReactNode }) {
  const me = useMe();

  if (me.data !== undefined) return children(me.data);
  if (me.isFetching) return <LoadingState fullScreen label={texts.session.checking} />;

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="grid w-full max-w-90 gap-4">
        <StatusMessage tone="error">{errorMessage(me.error)}</StatusMessage>
        <Button onClick={() => void me.refetch()}>{texts.common.retry}</Button>
      </div>
    </main>
  );
}
