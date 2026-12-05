import { Navigate, Outlet, useLocation } from 'react-router';
import { loginPath } from '@/features/auth';
import { SessionGate } from './SessionGate';

export function ProtectedLayout() {
  const { pathname, search } = useLocation();

  return (
    <SessionGate>
      {(user) =>
        user ? (
          <main className="mx-auto grid min-h-dvh w-full max-w-120 content-center gap-5 p-6">
            <Outlet />
          </main>
        ) : (
          <Navigate to={loginPath(pathname + search)} replace />
        )
      }
    </SessionGate>
  );
}
