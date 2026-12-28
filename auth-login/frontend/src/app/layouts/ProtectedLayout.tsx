import { Navigate, Outlet, useLocation } from 'react-router';
import { loginPath } from '@/features/auth';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { SessionGate } from './SessionGate';

export function ProtectedLayout() {
  const { pathname, search } = useLocation();

  return (
    <SessionGate>
      {(user) =>
        user ? (
          // Remounts the page when the identity changes: nothing rendered for another user survives
          <main key={user.id} className="mx-auto grid min-h-dvh w-full max-w-120 grid-cols-[minmax(0,1fr)] content-center gap-5 px-6 py-16">
            <Outlet />
            <ThemeToggle />
          </main>
        ) : (
          <Navigate to={loginPath(pathname + search)} replace />
        )
      }
    </SessionGate>
  );
}
