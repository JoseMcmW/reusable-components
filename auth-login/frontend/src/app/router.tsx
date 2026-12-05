import { createBrowserRouter, type RouteObject } from 'react-router';
import { authPages } from '@/features/auth';
import { homePages } from '@/features/home';
import { LoadingState } from '@/shared/ui/loading-state';
import { GuestOnly } from './layouts/GuestOnly';
import { ProtectedLayout } from './layouts/ProtectedLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { RequireRole } from './layouts/RequireRole';
import { NotFoundPage } from './pages/NotFoundPage';
import { RouteErrorPage } from './pages/RouteErrorPage';
import { paths } from './routes';

export const routes: RouteObject[] = [
  {
    ErrorBoundary: RouteErrorPage,
    HydrateFallback: () => <LoadingState fullScreen />,
    children: [
      {
        Component: PublicLayout,
        children: [
          {
            Component: GuestOnly,
            children: [
              { path: paths.login, lazy: authPages.login },
              { path: paths.register, lazy: authPages.register },
            ],
          },
          { path: paths.verifyEmail, lazy: authPages.verifyEmail },
          { path: paths.forgotPassword, lazy: authPages.forgotPassword },
          { path: paths.resetPassword, lazy: authPages.resetPassword },
          { path: '*', Component: NotFoundPage },
        ],
      },
      {
        Component: ProtectedLayout,
        children: [
          { path: paths.home, lazy: homePages.home },
          {
            element: <RequireRole role="admin" />,
            children: [{ path: paths.admin, lazy: homePages.admin }],
          },
        ],
      },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
