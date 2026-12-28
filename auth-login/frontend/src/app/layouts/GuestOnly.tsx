import { Navigate, Outlet, useSearchParams } from 'react-router';
import { safeReturnTo, useAuthConfig, useMe } from '@/features/auth';
import { LoadingState } from '@/shared/ui/loading-state';

/**
 * Pages for visitors without a session. Signing in ends up here too: once the user
 * is known, it is sent to the requested page.
 */
export function GuestOnly() {
  const me = useMe();
  // Asked together with the session and awaited: its button, arriving later, would push the form down
  const config = useAuthConfig();
  const [searchParams] = useSearchParams();

  if (me.data) return <Navigate to={safeReturnTo(searchParams.get('returnTo'))} replace />;
  // Only the first check of the session blocks: a later one must not discard what was typed. The other question is only
  // asked on arrival, also after a failure
  if ((me.isPending && me.errorUpdateCount === 0) || config.isPending) return <LoadingState />;
  return <Outlet />;
}
