import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { authPages } from '@/features/auth';
import { LoadingState } from '@/shared/ui/loading-state';
import { Screens } from './layouts/Screens';
import { GuestOnly } from './layouts/GuestOnly';
import { ProtectedLayout } from './layouts/ProtectedLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { RouteErrorPage } from './pages/RouteErrorPage';
import { privatePages } from './private-pages';
import { paths } from './routes';

/** The backend and older links use "/": it has to lead somewhere when the home page lives elsewhere. */
const rootRedirect: RouteObject[] =
  paths.home === '/' ? [] : [{ path: '/', element: <Navigate to={paths.home} replace /> }];

/** The tests pass their own private pages, so that they do not depend on the ones of the application. */
export const createRoutes = (pages: RouteObject[] = privatePages): RouteObject[] => [
  {
    Component: Screens,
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
          { path: paths.confirmEmailChange, lazy: authPages.confirmEmailChange },
          { path: '*', Component: NotFoundPage },
        ],
      },
      {
        Component: ProtectedLayout,
        children: [...rootRedirect, { path: paths.changeEmail, lazy: authPages.changeEmail }, ...pages],
      },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(createRoutes());
