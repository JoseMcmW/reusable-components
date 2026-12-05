import { Navigate, Outlet, useSearchParams } from 'react-router';
import { safeReturnTo, useMe } from '@/features/auth';
import { LoadingState } from '@/shared/ui/loading-state';

/**
 * Pages for visitors without a session. Signing in ends up here too: once the user
 * is known, it is sent to the requested page.
 */
export function GuestOnly() {
  const me = useMe();
  const [searchParams] = useSearchParams();

  if (me.data) return <Navigate to={safeReturnTo(searchParams.get('returnTo'))} replace />;
  // Only the first check blocks: a later one must not discard what was typed
  if (me.isPending && me.errorUpdateCount === 0) return <LoadingState />;
  return <Outlet />;
}
